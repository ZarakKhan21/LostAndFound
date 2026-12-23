import { expect, test } from '@playwright/test';
import { register, reportItem, signIn, signOut, uid, fixture } from './helpers';

test('finder reports → owner verifies → chat → both confirm → story', async ({ page }) => {
  const title = `Red notebook ${uid()}`;
  const note = `Back before my exam — thank you! ${uid()}`;
  const finderEmail = await register(page, 'Finder Flow');
  const itemId = await reportItem(page, title);
  await signOut(page);

  // Owner discovers the item
  const ownerEmail = await register(page, 'Owner Flow');
  await page.goto('/search?category=books&when=today');
  await page.getByRole('link', { name: new RegExp(title) }).click();
  await expect(page).toHaveURL(new RegExp(`/items/${itemId}`));
  await expect(page.getByText('Protected · answer to reveal').first()).toBeVisible();
  // Wrong answer → safe error
  await page.getByLabel('Your answer').fill('a heart');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('That answer didn’t match')).toBeVisible();
  await expect(page.getByText('2 of 3 attempts left')).toBeVisible();
  // Correct (normalised) answer → reveal + chat
  await page.getByLabel('Your answer').fill('  The EYE ');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('Correct — ownership verified')).toBeVisible();
  await expect(page.getByRole('img', { name: title, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Open private chat' }).click();
  await expect(page).toHaveURL(/\/chats\//);
  const chatPath = new URL(page.url()).pathname;
  const chat = page.getByRole('region', { name: /Chat about/ });
  await page.getByLabel('Message').fill('Hi! That’s my notebook.');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(chat.getByText('Hi! That’s my notebook.')).toBeVisible();

  // Finder replies, proposes a plan and confirms
  await signOut(page);
  await signIn(page, finderEmail);
  await page.goto(chatPath);
  await expect(chat.getByText('Hi! That’s my notebook.')).toBeVisible();
  await page.getByRole('button', { name: 'Propose a time & place' }).click();
  await page.getByRole('button', { name: 'Send proposal' }).click();
  await expect(page.getByText(/Waiting for Owner/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirm handover' }).first().click();
  await page.getByRole('button', { name: 'Yes, handed over' }).click();
  await expect(page.getByText(/Waiting for Owner to confirm/)).toBeVisible();

  // Owner accepts the plan and confirms
  await signOut(page);
  await signIn(page, ownerEmail);
  await page.goto(chatPath);
  await page.getByRole('button', { name: 'Accept' }).click();
  await expect(page.getByText(/Plan agreed/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Confirm handover' }).first().click();
  await page.getByRole('button', { name: 'Yes, I have it' }).click();
  await expect(page.getByRole('heading', { name: 'Returned. Nice one.' })).toBeVisible();
  await page.getByLabel(/Say thanks/).fill(note);
  await page.getByRole('button', { name: 'Add note to story' }).click();
  await expect(page.getByText('Thank-you note added')).toBeVisible();

  // Story is public; private details stay private
  await page.goto('/stories');
  await page.getByRole('link', { name: new RegExp(note) }).click();
  await expect(page).toHaveURL(/\/stories\/[0-9a-f-]{36}/);
  await expect(page.getByText(`“${note}”`)).toBeVisible();
  await expect(page.getByText('What is drawn on the first page?')).toHaveCount(0);

  // Finder earned 20 + 5 (fast) + 2 (note)
  await signOut(page);
  await signIn(page, finderEmail);
  await page.goto('/me');
  await expect(page.getByText('27 trust points')).toBeVisible();
});

test('upload validation and lockout after three wrong answers', async ({ page }) => {
  await register(page, 'Finder Lock');
  await page.goto('/report');
  await page.locator('input[type=file][accept^="image/jpeg"]').setInputFiles(fixture('not-an-image.jpg'));
  await expect(page.getByText('Upload failed')).toBeVisible();
  const itemId = await reportItem(page, `Lock test ${uid()}`, 'spiral eye');
  await signOut(page);

  // Signed-out visitors only ever get the frosted image
  await page.goto(`/items/${itemId}`);
  await expect(page.getByRole('link', { name: 'Sign in to answer' })).toBeVisible();
  expect(await page.locator('main img').count()).toBe(1);

  await register(page, 'Guesser Lock');
  await page.goto(`/items/${itemId}`);
  for (const g of ['one', 'two', 'three']) {
    await page.getByLabel('Your answer').fill(g);
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByRole('button', { name: 'Unlock' })).toBeVisible();
    await page.waitForTimeout(500);
  }
  await expect(page.getByRole('heading', { name: 'This item is locked for you' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unlock' })).toBeDisabled();
  expect(await page.locator('main img').count()).toBe(1); // still frosted only
});
