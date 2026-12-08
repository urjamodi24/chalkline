import { test, expect } from '@playwright/test';
import { syncStatus } from './helpers.js';

test('studying counts toward the streak and daily goal, and a journal entry is saved', async ({
  page,
}) => {
  const deck = `pg${Date.now().toString(36)}`;
  await page.goto(`/d/${deck}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');
  for (const [front, back] of [
    ['eins', 'one'],
    ['zwei', 'two'],
  ]) {
    await page.getByTestId('new-front').fill(front);
    await page.getByTestId('new-back').fill(back);
    await page.getByTestId('new-back').press('Enter');
  }
  await expect(page.getByTestId('card-count')).toHaveText('2 cards');

  // Nothing studied yet.
  await page.goto('/dashboard');
  await expect(page.getByTestId('streak')).toHaveText('0 days');

  await page.goto(`/d/${deck}/study`);
  for (let i = 0; i < 2; i++) {
    await expect(page.getByTestId('card-front')).toBeVisible();
    await page.keyboard.press('Space');
    await page.keyboard.press('3');
  }
  await expect(page.getByTestId('session-done')).toContainText('You reviewed 2 cards');

  // Write a journal entry after the session.
  await page.getByTestId('journal-learned').fill('Counting to two');
  await page.getByTestId('journal-hard').fill('Remembering zwei');
  await page.getByTestId('confidence-4').click();
  await page.getByTestId('journal-save').click();
  await expect(page.getByTestId('journal-saved')).toBeVisible();

  await page.goto('/dashboard');
  await expect(page.getByTestId('streak')).toHaveText('1 day');
  await expect(page.getByTestId('goal-today')).toContainText('2 of 20 cards');
  await expect(page.getByTestId('journal-entry')).toContainText('Counting to two');
});

test('a journal entry can be written from the Progress page', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByTestId('journal-write').click();
  const form = page.getByTestId('journal-form');
  await expect(form).toContainText('How did this day go?');
  // Guests are told why they cannot share, and how to.
  await expect(form).toContainText('Sign in');
  await form.getByTestId('journal-learned').fill('Wrote my first entry from Progress');
  await form.getByTestId('journal-save').click();
  await expect(page.getByTestId('journal-saved')).toBeVisible();
  await expect(page.getByTestId('journal-entry').first()).toContainText(
    'Wrote my first entry from Progress',
  );
});

test('a tutor invite link that does not exist says so', async ({ page }) => {
  const { accounts } = await syncStatus();
  test.skip(!accounts, 'needs Supabase');
  await page.goto('/join/doesnotexist123');
  await expect(page.getByTestId('join-invalid')).toBeVisible();
});
