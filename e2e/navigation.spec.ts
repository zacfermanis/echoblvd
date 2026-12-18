import { test, expect, gotoPath, PUBLIC_NAV_LABELS } from './fixtures';

test.describe('site navigation', () => {
  test('desktop nav lists public pages and hides Music', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Desktop nav is shown at md+');

    await gotoPath(page, '/');
    const nav = page.locator('nav').first();

    for (const label of PUBLIC_NAV_LABELS) {
      await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible();
    }

    await expect(nav.getByRole('link', { name: 'Music', exact: true })).toHaveCount(0);
    await expect(page.getByText('Music', { exact: true })).toHaveCount(0);
  });

  test('mobile menu lists public pages and hides Music', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Hamburger nav is shown below md');

    await gotoPath(page, '/');
    await page.getByRole('button', { name: 'Toggle mobile menu' }).click();

    const menu = page.locator('nav').first();
    for (const label of PUBLIC_NAV_LABELS) {
      await expect(menu.getByRole('link', { name: label, exact: true })).toBeVisible();
    }

    await expect(menu.getByRole('link', { name: 'Music', exact: true })).toHaveCount(0);
  });

  test('desktop nav links reach the expected pages', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Desktop nav is shown at md+');

    const destinations = [
      { label: 'Book', path: '/book', heading: 'Book Echo Blvd' },
      { label: 'Shows', path: '/shows', heading: 'Shows' },
      { label: 'Social', path: '/social', heading: 'Social' },
      { label: 'About', path: '/about', heading: 'About' },
      { label: 'Contact', path: '/contact', heading: 'Contact' },
      { label: 'Home', path: '/', heading: null },
    ] as const;

    await gotoPath(page, '/');

    for (const destination of destinations) {
      await page
        .locator('nav')
        .first()
        .getByRole('link', { name: destination.label, exact: true })
        .click();
      await expect(page).toHaveURL(new RegExp(`${destination.path.replace('/', '\\/')}(?:\\/)?$`));
      if (destination.heading) {
        await expect(
          page.getByRole('heading', { level: 1, name: destination.heading })
        ).toBeVisible();
      }
    }
  });
});
