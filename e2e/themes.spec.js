import { test, expect } from '@playwright/test';

test('a deck theme shows when studying and playing', async ({ page }) => {
  const deck = `th${Date.now().toString(36)}`;
  await page.goto(`/d/${deck}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');
  for (const [front, back] of [
    ['der Hund', 'the dog'],
    ['die Katze', 'the cat'],
    ['das Haus', 'the house'],
  ]) {
    await page.getByTestId('new-front').fill(front);
    await page.getByTestId('new-back').fill(back);
    await page.getByTestId('new-back').press('Enter');
  }

  await page.getByTestId('customize').click();
  const panel = page.getByTestId('theme-panel');
  await panel.getByTestId('preset-dark').click();
  await expect(panel.getByTestId('theme-preview')).toHaveAttribute('data-theme', 'dark');
  await panel.getByTestId('theme-font-serif').click();
  await expect(panel.getByTestId('theme-preview')).toHaveAttribute('data-theme', 'custom');
  await panel.getByTestId('theme-close').click();
  await expect(panel).toHaveCount(0);
  await page.waitForTimeout(1000); // let the saved look reach the sync server

  await page.goto(`/d/${deck}/study`);
  const scope = page.getByTestId('theme-scope');
  await expect(scope).toHaveAttribute('data-theme', 'custom');
  await expect(scope).toHaveCSS('background-color', 'rgb(17, 24, 39)');

  await page.goto(`/d/${deck}/games`);
  await expect(page.getByTestId('theme-scope')).toHaveAttribute('data-theme', 'custom');

  // Back to the default look: the page has no theme again.
  await page.goto(`/d/${deck}`);
  await page.getByTestId('customize').click();
  await page.getByTestId('preset-default').click();
  await page.getByTestId('theme-close').click();
  await page.waitForTimeout(1000);
  await page.goto(`/d/${deck}/study`);
  await expect(page.getByTestId('theme-scope')).not.toHaveAttribute('data-theme', /.*/);
});

test('a quiz theme reaches the homework page', async ({ page }) => {
  const quizId = `tq${Date.now().toString(36)}`;
  await page.goto(`/q/${quizId}`);
  await expect(page.getByTestId('question-count')).toHaveText('0 of 0 questions ready');
  await page.getByTestId('add-mcq').click();
  const card = page.getByTestId('question-card').last();
  await card.getByLabel('Question', { exact: true }).fill('der Hund means…');
  await card.getByLabel('Option 1', { exact: true }).fill('the cat');
  await card.getByLabel('Option 2', { exact: true }).fill('the dog');
  await card.getByLabel('Option 2 is the right answer').click();
  await expect(page.getByTestId('question-count')).toHaveText('1 of 1 questions ready');

  await page.getByTestId('customize').click();
  await page.getByTestId('preset-chalkboard').click();
  await page.getByTestId('theme-close').click();
  await page.waitForTimeout(1000);

  await page.goto(`/q/${quizId}/take`);
  await expect(page.getByTestId('take-question')).toHaveCount(1);
  await expect(page.getByTestId('theme-scope')).toHaveAttribute('data-theme', 'chalkboard');
});
