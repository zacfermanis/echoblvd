import { test, expect, gotoPath } from './fixtures';

test.describe('public pages', () => {
  test('home identifies Echo Blvd and offers booking', async ({ page }) => {
    const response = await gotoPath(page, '/');
    expect(response?.ok()).toBeTruthy();
    await expect(page).toHaveTitle(/Echo Blvd/i);
    await expect(page.getByRole('link', { name: 'Book Echo Blvd' }).first()).toBeVisible();
    await expect(page.getByRole('img', { name: 'Echo Blvd' }).first()).toBeVisible();
  });

  test('book page explains the live show offering', async ({ page }) => {
    const response = await gotoPath(page, '/book');
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole('heading', { level: 1, name: 'Book Echo Blvd' })).toBeVisible();
    await expect(page.getByText(/Raleigh-Durham/i).first()).toBeVisible();
  });

  test('shows page lists upcoming or empty-state copy', async ({ page }) => {
    const response = await gotoPath(page, '/shows');
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole('heading', { level: 1, name: 'Shows' })).toBeVisible();
    await expect(
      page.getByText(/Catch us live around the Triangle/i)
    ).toBeVisible();
  });

  test('social page loads even without Instagram credentials', async ({ page }) => {
    const response = await gotoPath(page, '/social');
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole('heading', { level: 1, name: 'Social' })).toBeVisible();
  });

  test('about page describes the band', async ({ page }) => {
    const response = await gotoPath(page, '/about');
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole('heading', { level: 1, name: 'About' })).toBeVisible();
    await expect(page.getByText(/Zac Fermanis/i)).toBeVisible();
  });

  test('contact page includes band email', async ({ page }) => {
    const response = await gotoPath(page, '/contact');
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole('heading', { level: 1, name: 'Contact' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'booking@echoblvd.com' })).toBeVisible();
  });

  test('music page is not publicly reachable', async ({ page }) => {
    const response = await gotoPath(page, '/music');
    expect(response?.status()).toBe(404);
    await expect(page.getByText('This page could not be found')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Music' })).toHaveCount(0);
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test('admin page prompts for a password when logged out', async ({ page }) => {
    const response = await gotoPath(page, '/admin');
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByRole('heading', { level: 1, name: 'Admin' })).toBeVisible();
    await expect(page.getByLabel('Admin Password')).toBeVisible();
  });
});
