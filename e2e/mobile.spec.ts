import { expect, test } from '@playwright/test';

test('mobile navigation: bottom nav and drawer menu', async ({ page }) => {
  await page.goto('/shelf');
  const bottom = page.getByRole('navigation', { name: 'Primary' });
  await expect(bottom).toBeVisible();
  await bottom.getByRole('link', { name: 'Stories' }).click();
  await expect(page).toHaveURL(/stories/);
  await page.getByRole('button', { name: 'Open menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Menu' });
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  // Touch targets in the bottom nav are at least 44px tall
  const box = await bottom.getByRole('link', { name: 'Shelf' }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});
