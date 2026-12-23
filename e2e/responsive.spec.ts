import { expect, test } from '@playwright/test';

const pages = ['/', '/shelf', '/search', '/stories', '/signin', '/register'];

for (const path of pages) {
  test(`no horizontal overflow and a main landmark on ${path}`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(path);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(400);
    await expect(page.locator('main#main')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
    await page.screenshot({ path: `test-results/screens/${info.project.name}${path.replace(/\//g, '_') || '_root'}.png`, fullPage: true });
  });
}

test('keyboard: skip link and focusable primary actions', async ({ page }) => {
  await page.goto('/shelf');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});

test('signed-in pages render on this viewport', async ({ page }, info) => {
  await page.goto('/signin');
  await page.getByLabel('University email').fill('zarak@cuiatd.edu.pk');
  await page.getByLabel('Password', { exact: true }).fill('LostFound!2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/shelf/);
  for (const p of ['/shelf', '/my-items', '/me', '/notifications', '/chats', '/report']) {
    await page.goto(p); await page.waitForLoadState('networkidle'); await page.waitForTimeout(400);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `overflow on ${p}`).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/screens/${info.project.name}-auth${p.replace(/\//g, '_')}.png`, fullPage: true });
  }
  await page.goto('/chats');
  await page.getByRole('link', { name: /Blue-capped bottle/ }).first().click();
  await expect(page).toHaveURL(/\/chats\//); await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'overflow on chat thread').toBeLessThanOrEqual(1);
  await page.screenshot({ path: `test-results/screens/${info.project.name}-auth_chat.png`, fullPage: true });
  await page.goto('/shelf');
  await page.getByRole('link', { name: /Key ring with teal fob/ }).click();
  await expect(page).toHaveURL(/\/items\//); await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'overflow on item').toBeLessThanOrEqual(1);
  await page.screenshot({ path: `test-results/screens/${info.project.name}-auth_item.png`, fullPage: true });
});
