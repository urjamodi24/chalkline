import { test, expect } from '@playwright/test';

// A real 1×1 PNG, so the browser can decode and shrink it like any chosen file.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const file = (name) => ({ name, mimeType: 'image/png', buffer: PNG });
// Guests' pictures are shrunk and kept inside the quiz or deck.
const INLINE = /^data:image\/(webp|jpeg);base64,/;

test('a quiz question and its options can have pictures', async ({ page }) => {
  test.setTimeout(120_000);
  const quizId = `im${Date.now().toString(36)}`;
  await page.goto(`/q/${quizId}`);
  await expect(page.getByTestId('question-count')).toHaveText('0 of 0 questions ready');
  await page.getByTestId('quiz-title').fill('Planets');
  await page.getByTestId('add-mcq').click();
  const card = page.getByTestId('question-card').last();
  await card.getByLabel('Question', { exact: true }).fill('Which planet is this?');

  // A picture on the question, described from its file name.
  await card.getByTestId('question-image-file').setInputFiles(file('red-planet.png'));
  await expect(card.getByTestId('question-image-alt')).toHaveValue('red planet');
  await card.getByTestId('question-image-alt').fill('A small red planet');

  // A picture on the right option, which keeps its text.
  await card.getByLabel('Option 1', { exact: true }).fill('Venus');
  await card.getByLabel('Option 2', { exact: true }).fill('Mars');
  await card.getByTestId('option-1-image-file').setInputFiles(file('mars.png'));
  await expect(card.getByTestId('option-1-image-alt')).toHaveValue('mars');
  await card.getByLabel('Option 2 is the right answer').click();
  await expect(card.getByLabel('Option 2', { exact: true })).toHaveValue('Mars');
  await expect(page.getByTestId('question-count')).toHaveText('1 of 1 questions ready');
  await page.waitForTimeout(1000);

  // Students see both pictures, and the quiz is marked as before.
  await page.goto(`/q/${quizId}/take`);
  const q = page.getByTestId('take-question');
  await expect(q).toHaveCount(1);
  await expect(q.getByRole('img', { name: 'A small red planet' })).toHaveAttribute('src', INLINE);
  await expect(q.getByTestId('option-1').getByRole('img', { name: 'mars' })).toBeVisible();
  await q.getByTestId('option-1').click();
  await page.getByTestId('submit-quiz').click();
  await expect(page.getByTestId('quiz-result')).toContainText('1 / 1');

  // Removing a picture leaves a valid question.
  await page.goto(`/q/${quizId}`);
  const again = page.getByTestId('question-card').last();
  await again.getByTestId('question-image-remove').click();
  await expect(again.getByTestId('question-image-add')).toBeVisible();
  await expect(page.getByTestId('question-count')).toHaveText('1 of 1 questions ready');
});

test('flashcards can have pictures, and the games use them', async ({ page }) => {
  test.setTimeout(120_000);
  const deck = `ip${Date.now().toString(36)}`;
  await page.goto(`/d/${deck}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');

  // A picture-only front.
  await page.getByTestId('new-front-image-file').setInputFiles(file('red-planet.png'));
  await expect(page.getByTestId('new-front-image-alt')).toHaveValue('red planet');
  await page.getByTestId('new-back').fill('Mars');
  await page.getByTestId('add-card').click();

  // A plain text card, and one whose back is only a picture.
  await page.getByTestId('new-front').fill('Venus');
  await page.getByTestId('new-back').fill('Morning star');
  await page.getByTestId('add-card').click();
  await page.getByTestId('new-front').fill('Earth');
  await page.getByTestId('new-back-image-file').setInputFiles(file('blue-marble.png'));
  await page.getByTestId('add-card').click();
  await expect(page.getByTestId('card-count')).toHaveText('3 cards');
  await expect(page.getByTestId('card-0-front-image-alt')).toHaveValue('red planet');
  await page.waitForTimeout(1000);

  // Study shows the picture on the front.
  await page.getByTestId('study').click();
  await expect(
    page.getByTestId('flashcard').getByRole('img', { name: 'red planet' }),
  ).toHaveAttribute('src', INLINE);

  // Match the pairs uses every card, pictures included.
  await page.goto(`/d/${deck}/games`);
  const area = page.getByTestId('game-area');
  await expect(area.locator('[data-testid^="match-left-"]')).toHaveCount(3);
  await expect(area.getByRole('img', { name: 'red planet' })).toBeVisible();
  await expect(area.getByRole('img', { name: 'blue marble' })).toBeVisible();
  await expect(page.getByTestId('game-skipped')).toHaveCount(0);

  // Fill the gap types the back, so the picture-only back is left out, and says so.
  await page.getByTestId('game-gap').click();
  await expect(page.getByTestId('game-skipped')).toContainText('1 card is left out');
});
