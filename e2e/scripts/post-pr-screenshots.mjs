#!/usr/bin/env node
/**
 * Posts Playwright gallery screenshots on the pull request.
 *
 * `gh pr comment --attach` needs repository write that GITHUB_TOKEN does not
 * have, so attach is best-effort. The reliable path stores PNGs on a git
 * branch (`e2e-screenshots/pr-N`) and embeds raw.githubusercontent.com URLs
 * in a sticky PR comment.
 */

import { spawnSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const MARKER = '<!-- playwright-screenshots -->';
const SCREENSHOT_DIR = path.join(process.cwd(), 'test-results', 'pr-screenshots');
const RESULTS_PATH = path.join(process.cwd(), 'test-results', 'results.json');

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env: ${name}`);
  return value;
}

function githubApi(pathname, token, method, body) {
  return fetch(`https://api.github.com${pathname}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'echoblvd-playwright-screenshots',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function githubJson(pathname, token, method = 'GET', body) {
  const response = await githubApi(pathname, token, method, body);
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const message = payload.message ?? text ?? response.statusText;
    const error = new Error(`GitHub API ${method} ${pathname} failed: ${response.status} ${message}`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

async function listPngs(directory) {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.png'))
      .map((entry) => entry.name)
      .sort((left, right) => {
        const leftFailed = left.startsWith('failed-') ? 1 : 0;
        const rightFailed = right.startsWith('failed-') ? 1 : 0;
        if (leftFailed !== rightFailed) return leftFailed - rightFailed;
        return left.localeCompare(right);
      });
  } catch {
    return [];
  }
}

function readStats() {
  return readFile(RESULTS_PATH, 'utf8')
    .then((raw) => {
      const parsed = JSON.parse(raw);
      const stats = parsed.stats ?? {};
      return {
        expected: Number(stats.expected ?? 0),
        unexpected: Number(stats.unexpected ?? 0),
        skipped: Number(stats.skipped ?? 0),
        flaky: Number(stats.flaky ?? 0),
      };
    })
    .catch(() => null);
}

function groupScreenshots(filenames) {
  const groups = new Map();
  for (const filename of filenames) {
    const base = filename.replace(/\.png$/i, '');
    const separator = base.lastIndexOf('--');
    const pageName = separator === -1 ? base : base.slice(0, separator);
    const project = separator === -1 ? 'default' : base.slice(separator + 2);
    const group = groups.get(pageName) ?? [];
    group.push({ filename, project });
    groups.set(pageName, group);
  }
  return groups;
}

function imageSrc(entry, urlByFilename) {
  return urlByFilename.get(entry.filename) ?? entry.filename;
}

function buildComment({ stats, filenames, runUrl, urlByFilename }) {
  const lines = [MARKER, '## Playwright screenshots', ''];

  if (stats) {
    const failed = stats.unexpected;
    const status = failed > 0 ? 'failed' : 'passed';
    lines.push(
      `E2E **${status}**: ${stats.expected} passed, ${failed} failed, ${stats.flaky} flaky, ${stats.skipped} skipped.`,
      ''
    );
  }

  lines.push(`Full HTML report: [workflow run artifacts](${runUrl}).`, '');

  if (filenames.length === 0) {
    lines.push('_No screenshots were captured for this run._');
    return lines.join('\n');
  }

  const groups = groupScreenshots(filenames);
  for (const [pageName, entries] of groups) {
    lines.push(`### ${pageName}`, '');
    for (const entry of entries) {
      lines.push(
        `**${entry.project}**`,
        '',
        `![${pageName} ${entry.project}](${imageSrc(entry, urlByFilename)})`,
        ''
      );
    }
  }

  return lines.join('\n');
}

function ghSupportsAttach() {
  const help = spawnSync('gh', ['pr', 'comment', '--help'], { encoding: 'utf8' });
  const text = `${help.stdout ?? ''}\n${help.stderr ?? ''}`;
  return text.includes('--attach');
}

function runGh(args) {
  const result = spawnSync('gh', args, {
    encoding: 'utf8',
    env: process.env,
  });
  if (result.status !== 0) {
    throw new Error(
      `gh ${args.join(' ')} failed (${result.status}): ${result.stderr || result.stdout}`
    );
  }
  return result.stdout;
}

async function findExistingComment({ owner, repo, token, prNumber }) {
  const comments = await githubJson(
    `/repos/${owner}/${repo}/issues/${prNumber}/comments?per_page=100`,
    token
  );
  if (!Array.isArray(comments)) return undefined;
  return comments.find((comment) => typeof comment.body === 'string' && comment.body.includes(MARKER));
}

async function postWithAttach({ prNumber, body, filenames }) {
  const bodyFile = path.join(tmpdir(), 'playwright-pr-comment.md');
  await writeFile(bodyFile, body);
  const args = ['pr', 'comment', String(prNumber), '--body-file', bodyFile];
  for (const filename of filenames) {
    args.push('--attach', path.join(SCREENSHOT_DIR, filename));
  }
  runGh(args);
}

async function uploadScreenshotsToGit({ owner, repo, token, prNumber, runId, filenames }) {
  const tree = [];
  for (const filename of filenames) {
    const bytes = await readFile(path.join(SCREENSHOT_DIR, filename));
    const blob = await githubJson(`/repos/${owner}/${repo}/git/blobs`, token, 'POST', {
      content: Buffer.from(bytes).toString('base64'),
      encoding: 'base64',
    });
    tree.push({
      path: filename,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  const treeResponse = await githubJson(`/repos/${owner}/${repo}/git/trees`, token, 'POST', {
    tree,
  });
  const commit = await githubJson(`/repos/${owner}/${repo}/git/commits`, token, 'POST', {
    message: `Playwright screenshots for PR #${prNumber} (run ${runId})`,
    tree: treeResponse.sha,
  });

  // A real branch keeps the commit reachable so raw.githubusercontent.com
  // can serve the PNGs. This prefix is not a Playwright trigger (only main).
  const refName = `heads/e2e-screenshots/pr-${prNumber}`;
  try {
    await githubJson(`/repos/${owner}/${repo}/git/refs`, token, 'POST', {
      ref: `refs/${refName}`,
      sha: commit.sha,
    });
  } catch (error) {
    if (error.status !== 422) throw error;
    await githubJson(`/repos/${owner}/${repo}/git/refs/${refName}`, token, 'PATCH', {
      sha: commit.sha,
      force: true,
    });
  }

  return new Map(
    filenames.map((filename) => [
      filename,
      `https://raw.githubusercontent.com/${owner}/${repo}/${commit.sha}/${encodeURI(filename)}?run=${runId}`,
    ])
  );
}

async function upsertComment({ owner, repo, token, prNumber, body }) {
  const existing = await findExistingComment({ owner, repo, token, prNumber });
  if (existing) {
    await githubJson(
      `/repos/${owner}/${repo}/issues/comments/${existing.id}`,
      token,
      'PATCH',
      { body }
    );
    return;
  }

  await githubJson(`/repos/${owner}/${repo}/issues/${prNumber}/comments`, token, 'POST', {
    body,
  });
}

async function main() {
  if (process.env.GITHUB_EVENT_NAME && process.env.GITHUB_EVENT_NAME !== 'pull_request') {
    console.log('Skipping screenshot comment (not a pull_request event).');
    return;
  }

  const token = requiredEnv('GITHUB_TOKEN');
  process.env.GH_TOKEN = process.env.GH_TOKEN ?? token;
  const repository = requiredEnv('GITHUB_REPOSITORY');
  const [owner, repo] = repository.split('/');
  const prNumber = requiredEnv('PR_NUMBER');
  const runId = process.env.GITHUB_RUN_ID ?? 'local';
  const serverUrl = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
  const runUrl = `${serverUrl}/${repository}/actions/runs/${runId}`;

  const filenames = await listPngs(SCREENSHOT_DIR);
  const stats = await readStats();
  const existing = await findExistingComment({ owner, repo, token, prNumber });

  // GITHUB_TOKEN cannot use `gh pr comment --attach` ("write access to the
  // repository"). Try it first; if it works, drop the previous sticky comment
  // by id so we do not delete the one we just posted.
  if (filenames.length > 0 && ghSupportsAttach()) {
    try {
      const body = buildComment({
        stats,
        filenames,
        runUrl,
        urlByFilename: new Map(),
      });
      await postWithAttach({ prNumber, body, filenames });
      if (existing) {
        await githubJson(
          `/repos/${owner}/${repo}/issues/comments/${existing.id}`,
          token,
          'DELETE'
        );
      }
      console.log(`Attached ${filenames.length} Playwright screenshots on PR #${prNumber}.`);
      return;
    } catch (error) {
      console.warn(
        `gh --attach failed (${error.message}); embedding screenshots via git storage instead.`
      );
    }
  }

  let urlByFilename = new Map();
  if (filenames.length > 0) {
    urlByFilename = await uploadScreenshotsToGit({
      owner,
      repo,
      token,
      prNumber,
      runId,
      filenames,
    });
  }

  const body = buildComment({ stats, filenames, runUrl, urlByFilename });
  await upsertComment({ owner, repo, token, prNumber, body });
  console.log(
    `Posted Playwright screenshot comment on PR #${prNumber} (${filenames.length} images).`
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
