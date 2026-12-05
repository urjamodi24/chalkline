import { test, expect } from '@playwright/test';

const CARDS = {
  'der Hund': 'the dog',
  'die Katze': 'the cat',
  'das Haus': 'the house',
  'der Baum': 'the tree',
};

test('all four games run from one deck', async ({ page }) => {
  test.setTimeout(120_000);
  const deck = `gm${Date.now().toString(36)}`;
  await page.goto(`/d/${deck}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');
  for (const [front, back] of Object.entries(CARDS)) {
    await page.getByTestId('new-front').fill(front);
    await page.getByTestId('new-back').fill(back);
    await page.getByTestId('new-back').press('Enter');
  }
  await expect(page.getByTestId('card-count')).toHaveText('4 cards');
  await page.getByTestId('games').click();

  // Match the pairs: click each word, then its meaning.
  const area = page.getByTestId('game-area');
  await expect(area.locator('[data-testid^="match-left-"]')).toHaveCount(4);
  for (const [front, back] of Object.entries(CARDS)) {
    const left = area.locator('[data-testid^="match-left-"]', { hasText: front });
    await left.click();
    await expect(left).toHaveCSS('scale', '1.05'); // the picked card grows
    await area.locator('[data-testid^="match-right-"]', { hasText: back }).click();
    if (front === 'der Hund') await expect(left).toBeHidden(); // a matched pair fades out
  }
  await expect(page.getByTestId('game-done')).toContainText('All 4 pairs in 4 tries');

  // Fill the gap and spelling scramble: type each meaning (capitals don't matter).
  for (const game of ['gap', 'scramble']) {
    await page.getByTestId(`game-${game}`).click();
    for (let i = 0; i < 4; i++) {
      const front = await page.getByTestId('game-front').innerText();
      if (game === 'scramble') {
        const letters = await page.getByTestId('scrambled').innerText();
        const sorted = (t) => [...t.replace(/\s/g, '')].sort().join('');
        expect(sorted(letters)).toBe(sorted(CARDS[front]));
      }
      await page.getByTestId('game-input').fill(CARDS[front].toUpperCase());
      await page.getByTestId('game-check').click();
      await expect(page.getByTestId('game-feedback')).toHaveText('Right!');
      await page.getByTestId('game-check').click();
    }
    await expect(page.getByTestId('game-done')).toContainText('4 of 4 right');
  }

  // Speed round: the clock runs, and right answers score.
  await page.getByTestId('game-speed').click();
  await expect(page.getByTestId('speed-timer')).toHaveText(/0:(59|60)/);
  for (let i = 0; i < 3; i++) {
    const front = await page.getByTestId('game-front').innerText();
    await page.getByTestId('speed-option').filter({ hasText: CARDS[front] }).click();
  }
  await expect(page.getByTestId('speed-score')).toHaveText('Score 3');
});

/** Makes a deck from [front, back, category?] rows and opens its games. */
async function deckWithGames(page, rows) {
  const deck = `gn${Date.now().toString(36)}`;
  await page.goto(`/d/${deck}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');
  for (const [front, back, category] of rows) {
    await page.getByTestId('new-front').fill(front);
    await page.getByTestId('new-back').fill(back);
    if (category) await page.getByTestId('new-category').fill(category);
    await page.getByTestId('new-back').press('Enter');
  }
  await expect(page.getByTestId('card-count')).toHaveText(`${rows.length} cards`);
  await page.getByTestId('games').click();
}

test('memory flip, hangman and sorting', async ({ page }) => {
  test.setTimeout(120_000);
  const rows = [
    ['dog', 'Hund', 'Animals'],
    ['cat', 'Katze', 'Animals'],
    ['house', 'Haus', 'Things'],
    ['tree', 'Baum', 'Plants'],
  ];
  await deckWithGames(page, rows);

  // Memory Flip: a wrong pair turns back over; the two sides of a card stay up.
  await page.getByTestId('game-memory').click();
  const tiles = page.getByTestId('memory-tile');
  await expect(tiles).toHaveCount(8);
  const ids = [...new Set(await tiles.evaluateAll((ts) => ts.map((t) => t.dataset.card)))];
  const [a, b] = ids;
  await tiles
    .and(page.locator(`[data-card="${a}"]`))
    .first()
    .click();
  await tiles
    .and(page.locator(`[data-card="${b}"]`))
    .first()
    .click();
  await expect(page.locator('[data-up="true"]')).toHaveCount(0);
  for (const id of ids) {
    const pair = tiles.and(page.locator(`[data-card="${id}"]`));
    await pair.nth(0).click();
    await pair.nth(1).click();
  }
  await expect(page.getByTestId('game-done')).toContainText('All 4 pairs in 5 moves');

  // Hangman: the clue is the back; guess the front's letters.
  await page.getByTestId('game-hangman').click();
  const word = Object.fromEntries(rows.map(([f, back]) => [back, f]));
  for (let i = 0; i < 4; i++) {
    const clue = (await page.getByTestId('hangman-clue').innerText()).replace(/^Clue\s*/i, '');
    const front = word[clue.trim()];
    if (i === 0) {
      await page.keyboard.press('q'); // typed guesses count too
      await expect(page.getByTestId('hangman-left')).toContainText('5 wrong guesses left');
    }
    for (const l of new Set(front)) await page.getByTestId(`letter-${l}`).click();
    await expect(page.getByTestId('hangman-result')).toHaveText('You got it!');
    await page.getByTestId('hangman-next').click();
  }
  await expect(page.getByTestId('game-done')).toContainText('4 of 4 words guessed');

  // Sorting: put a card wrong, check, fix it.
  await page.getByTestId('game-sorting').click();
  const tray = page.getByTestId('sort-tray');
  const category = Object.fromEntries(rows.map(([f, , c]) => [f, c]));
  for (const [front] of rows) {
    await tray.getByRole('button', { name: front, exact: true }).click();
    const into = front === 'tree' ? 'Things' : category[front];
    await page.getByTestId(`bucket-button-${into}`).click();
  }
  await page.getByTestId('sort-check').click();
  await expect(page.getByTestId('sort-result')).toContainText('3 of 4 right');
  await page.getByTestId('sort-retry').click();
  await tray.getByRole('button', { name: 'tree', exact: true }).click();
  await page.getByTestId('bucket-button-Plants').click();
  await page.getByTestId('sort-check').click();
  await expect(page.getByTestId('game-done')).toContainText('All 4 sorted right!');
});

test('match the pairs keeps still for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await deckWithGames(page, [
    ['der Hund', 'the dog'],
    ['die Katze', 'the cat'],
    ['das Haus', 'the house'],
  ]);
  const area = page.getByTestId('game-area');
  const left = area.locator('[data-testid^="match-left-"]', { hasText: 'der Hund' });
  await left.click();
  await expect(left).toHaveCSS('scale', 'none'); // no grow
  await area.locator('[data-testid^="match-right-"]', { hasText: 'the dog' }).click();
  await page.waitForTimeout(1200);
  await expect(left).toBeVisible(); // no fade: it stays, dimmed
  await expect(left).toHaveCSS('opacity', '0.5');
});
