import { test as base, expect, type Page, type TestInfo } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const PR_SCREENSHOT_DIR = path.join(
  process.cwd(),
  'test-results',
  'pr-screenshots'
);

const PUBLIC_NAV_LABELS = [
  'Home',
  'Book',
  'Shows',
  'Social',
  'About',
  'Contact',
] as const;

export { expect, PUBLIC_NAV_LABELS };

export async function stabilizePage(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation: none !important;
        animation-duration: 0s !important;
        transition: none !important;
        caret-color: transparent !important;
      }
    `,
  });
  await page.evaluate(() => {
    document.querySelectorAll('video').forEach((video) => {
      video.pause();
      video.muted = true;
      video.autoplay = false;
      try {
        video.currentTime = 0;
      } catch {
        // Some browsers throw if the media is not seekable yet.
      }
    });
  });
}

export async function gotoPath(page: Page, pathname: string) {
  const response = await page.goto(pathname, { waitUntil: 'domcontentloaded' });
  await page.locator('nav').first().waitFor();
  return response;
}

function screenshotSlug(testInfo: TestInfo, name: string) {
  const raw = `${name}--${testInfo.project.name}`;
  return raw.replace(/[^\w.-]+/g, '-').slice(0, 80);
}

export async function capturePrScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string
) {
  await stabilizePage(page);
  await mkdir(PR_SCREENSHOT_DIR, { recursive: true });
  const filePath = path.join(PR_SCREENSHOT_DIR, `${screenshotSlug(testInfo, name)}.png`);
  const body = await page.screenshot({ fullPage: true, animations: 'disabled' });
  await writeFile(filePath, body);
  await testInfo.attach(name, { body, contentType: 'image/png' });
  return filePath;
}

async function attachAfterEachScreenshot(page: Page, testInfo: TestInfo) {
  await stabilizePage(page);
  const body = await page.screenshot({ fullPage: true, animations: 'disabled' });
  await testInfo.attach('screenshot', { body, contentType: 'image/png' });

  if (testInfo.status !== testInfo.expectedStatus) {
    await mkdir(PR_SCREENSHOT_DIR, { recursive: true });
    const filePath = path.join(
      PR_SCREENSHOT_DIR,
      `failed-${screenshotSlug(testInfo, testInfo.title)}.png`
    );
    await writeFile(filePath, body);
  }
}

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await use(page);
    try {
      await attachAfterEachScreenshot(page, testInfo);
    } catch {
      // The page may already be closed after a failed navigation.
    }
  },
});
