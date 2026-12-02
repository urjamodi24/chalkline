import { test, expect } from '@playwright/test';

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
