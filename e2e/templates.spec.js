import { test, expect } from '@playwright/test';

test('a guest finds a deck template, tries it, copies it and edits the copy', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  // A click while the page is still starting up can be lost, so try again until it opens.
  const link = page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Templates' });
  await expect(async () => {
    await link.click();
    await expect(page).toHaveURL(/\/templates$/, { timeout: 5_000 });
  }).toPass({ timeout: 30_000 });

  // Filter to flashcards and open Biology 101.
  await page.getByTestId('gallery-tab-deck').click();
  await expect(page.getByTestId('gallery-item')).toHaveCount(3);
  await page
    .getByRole('link', { name: /Biology 101/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Biology 101: The Cell' })).toBeVisible();

  // Preview: flip a card, then play Match the pairs with the template's cards.
  await expect(page.getByTestId('preview-card')).toContainText('Nucleus');
  await page.getByTestId('preview-card').click();
  await expect(page.getByTestId('preview-card')).toContainText("Holds the cell's DNA");
  await page.getByTestId('preview-games').click();
  await expect(
    page.getByTestId('game-area').locator('[data-testid^="match-left-"]'),
  ).not.toHaveCount(0);

  // See how it's made: every card, with notes.
  await page.getByTestId('mode-made').click();
  await expect(page.getByTestId('made-card')).toHaveCount(10);
  await expect(page.getByTestId('made-note').first()).toBeVisible();

  // Duplicate & Edit opens a new deck of our own, already filled in.
  await page.getByTestId('duplicate-biology-cell').click();
  await expect(page).toHaveURL(/\/d\/[A-Za-z0-9_-]+$/);
  await expect(page.getByTestId('card-count')).toHaveText('10 cards');
  await expect(page.getByTestId('deck-title')).toHaveValue('Biology 101: The Cell');

  // The copy is ours to change, and the change is saved.
  await page.getByLabel('Card 1 front', { exact: true }).fill('Nucleus (control centre)');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(page.getByLabel('Card 1 front', { exact: true })).toHaveValue(
    'Nucleus (control centre)',
  );
  await expect(page.getByTestId('card-count')).toHaveText('10 cards');
});

test('a quiz template can be tried, inspected and copied', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/templates/spanish-verbs');
  await expect(page.getByTestId('preview-question')).toHaveCount(7);
  await page.getByTestId('preview-question').first().getByTestId('option-1').click();
  await page.getByTestId('preview-check').click();
  await expect(page.getByTestId('preview-score')).toContainText('out of 7');

  await page.getByTestId('mode-made').click();
  await expect(page.getByTestId('made-question')).toHaveCount(7);
  await expect(page.getByTestId('how-its-made')).toContainText('Ignore accents: on');

  await page.getByTestId('duplicate-spanish-verbs').click();
  await expect(page).toHaveURL(/\/q\/[A-Za-z0-9_-]+$/);
  await expect(page.getByTestId('question-count')).toHaveText('7 of 7 questions ready');
  await expect(page.getByTestId('quiz-title')).toHaveValue('Basic Spanish Verbs');
});

test('a board template is copied onto a new board', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/templates?kind=board');
  await expect(page.getByTestId('gallery-item')).toHaveCount(5);
  await page.getByTestId('duplicate-project-brainstorm').click();
  await expect(page).toHaveURL(/\/b\/[A-Za-z0-9_-]+$/);
  await page.getByTestId('name-input').fill('Tess');
  await page.getByTestId('name-submit').click();
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  // A title, then a heading and a sticky note for each of the four columns.
  await expect(page.getByTestId('board-canvas')).toHaveAttribute('data-mark-count', '9');
});

test('templates show off pictures and looks, and copies keep them', async ({ page }) => {
  test.setTimeout(120_000);

  // A deck in the Dark look, with a dot picture on each front.
  await page.goto('/templates/times-tables');
  await expect(page.getByTestId('theme-scope')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByTestId('preview-card').getByRole('img')).toHaveAttribute(
    'alt',
    '6 rows of 6 dots',
  );
  await page.getByTestId('mode-made').click();
  await expect(page.getByTestId('made-theme')).toContainText('Dark');
  await expect(page.getByTestId('made-card').first().getByRole('img')).toBeVisible();

  await page.getByTestId('duplicate-times-tables').click();
  await expect(page).toHaveURL(/\/d\/[A-Za-z0-9_-]+$/);
  await expect(page.getByTestId('card-count')).toHaveText('10 cards');
  const deckUrl = page.url();
  await page.waitForTimeout(1000);
  await page.goto(`${deckUrl}/study`);
  await expect(page.getByTestId('theme-scope')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('img', { name: /rows of \d dots/ })).toBeVisible();

  // A quiz in the Pastel look, with a picture question and picture options.
  await page.goto('/templates/fractions-check');
  await expect(page.getByTestId('theme-scope')).toHaveAttribute('data-theme', 'pastel');
  const first = page.getByTestId('preview-question').first();
  await expect(first.getByRole('img')).toHaveAttribute('alt', /3 parts shaded/);
  await expect(
    page
      .getByTestId('preview-question')
      .nth(1)
      .getByRole('img', { name: /3 of 4 parts/ }),
  ).toBeVisible();

  await page.getByTestId('duplicate-fractions-check').click();
  await expect(page).toHaveURL(/\/q\/[A-Za-z0-9_-]+$/);
  await expect(page.getByTestId('question-count')).toHaveText('8 of 8 questions ready');
  const quizUrl = page.url();
  await page.waitForTimeout(1000);
  await page.goto(`${quizUrl}/take`);
  await expect(page.getByTestId('take-question')).toHaveCount(8);
  await expect(page.getByTestId('theme-scope')).toHaveAttribute('data-theme', 'pastel');
  await expect(page.getByTestId('take-question').first().getByRole('img')).toBeVisible();
});
