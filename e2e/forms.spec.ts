import { test, expect, gotoPath } from './fixtures';

test.describe('public forms', () => {
  test('contact form validates required fields without submitting', async ({ page }) => {
    await gotoPath(page, '/contact');
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Message')).toBeVisible();

    await page.getByRole('button', { name: 'Send Message' }).click();
    await expect(page.getByText('All fields are required.')).toBeVisible();
  });

  test('booking form shows required event fields', async ({ page }) => {
    await gotoPath(page, '/book');
    await expect(page.getByLabel('Name *')).toBeVisible();
    await expect(page.getByLabel('Email *')).toBeVisible();
    await expect(page.getByLabel('Event Date *')).toBeVisible();
    await expect(page.getByLabel('Event Type *')).toBeVisible();
    await expect(page.getByLabel('Event Location (venue and city) *')).toBeVisible();

    await page.getByRole('button', { name: 'Request Availability & Quote' }).click();
    await expect(
      page.getByText('Please fill in all required fields marked with *.')
    ).toBeVisible();
  });
});
