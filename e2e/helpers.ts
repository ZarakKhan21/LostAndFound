import { expect, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const fixture = (name: string) => path.join(here, 'fixtures', name);
export const uid = () => Math.random().toString(36).slice(2, 8);
const PASSWORD = 'correct horse battery';

/** The frontend-only build keeps data per browser, so personas are switched within one page. */
export async function signOut(page: Page) {
  await page.getByLabel('View as').selectOption('');
  await expect(page).toHaveURL(/\/$|\/welcome/);
  await expect(page.getByLabel('View as')).toHaveValue('');
  await expect(page.getByRole('link', { name: 'Create account' }).first()).toBeVisible();
}

export async function register(page: Page, name: string) {
  const email = `${name.split(' ')[0]!.toLowerCase()}.${uid()}@cuiatd.edu.pk`;
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('University email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel(/only meet at public campus spots/).check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/shelf/);
  return email;
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/signin');
  await page.getByLabel('University email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/shelf/);
}

/** Walks the whole six-step report wizard and returns the new item id. */
export async function reportItem(page: Page, title: string, answer = 'an eye') {
  await page.goto('/report');
  await page.locator('input[type=file][accept^="image/jpeg"]').setInputFiles(fixture('notebook.jpg'));
  await expect(page.getByAltText(/Frosted preview/)).toBeVisible();
  await page.getByLabel('I checked that no names, numbers or faces are readable').check();
  await page.getByRole('button', { name: 'Looks good' }).click();
  await page.getByLabel('Category').selectOption('books');
  await page.getByLabel('Short description').fill(title);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Cafeteria' }).first().click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'What is drawn on the first page?' }).click();
  await page.getByLabel('Correct answer').fill(answer);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel(/Library front desk/).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel(/keep the item safe/).check();
  await page.getByRole('button', { name: 'Publish to shelf' }).click();
  await expect(page.getByRole('heading', { name: 'It’s on the shelf.' })).toBeVisible();
  return page.url().split('/').pop()!;
}
