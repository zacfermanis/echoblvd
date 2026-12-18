import { test, capturePrScreenshot, gotoPath } from './fixtures';

const galleryPages = [
  { name: 'home', path: '/' },
  { name: 'book', path: '/book' },
  { name: 'shows', path: '/shows' },
  { name: 'social', path: '/social' },
  { name: 'about', path: '/about' },
  { name: 'contact', path: '/contact' },
  { name: 'music-404', path: '/music' },
] as const;

test.describe('PR screenshot gallery', () => {
  for (const pageInfo of galleryPages) {
    test(`captures ${pageInfo.name}`, async ({ page }, testInfo) => {
      await gotoPath(page, pageInfo.path);
      await capturePrScreenshot(page, testInfo, pageInfo.name);
    });
  }
});
