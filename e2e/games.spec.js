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
    await area.locator('[data-testid^="match-left-"]', { hasText: front }).click();
    await area.locator('[data-testid^="match-right-"]', { hasText: back }).click();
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
