import { test, expect } from '@playwright/test';

/** Fills this browser's lists before the page loads, as if many were opened before. */
async function seed(page, entries) {
  await page.addInitScript((data) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(data)) {
      localStorage.setItem(key, JSON.stringify(value));
    }
  }, entries);
}

const items = (n, prefix) =>
  Array.from({ length: n }, (_, i) => ({
    id: `pg${prefix}${String(i).padStart(3, '0')}`,
    title: `${prefix === 'deck' ? 'Deck' : 'Board'} ${i + 1}${i === 7 ? ' volcanoes' : ''}`,
    openedAt: Date.now() - i * 60_000,
  }));

test('a long list of decks shows 20 at a time and can be searched', async ({ page }) => {
  await seed(page, { 'chalkline:decks': items(45, 'deck') });
  await page.goto('/decks');
  const list = page.getByTestId('deck-list');
  await expect(list.getByRole('link')).toHaveCount(20);
  await expect(page.getByTestId('load-more-local-count')).toHaveText('Showing 20 of 45');
  await page.getByTestId('load-more-local').click();
  await expect(list.getByRole('link')).toHaveCount(40);
  await page.getByTestId('load-more-local').click();
  await expect(list.getByRole('link')).toHaveCount(45);
  await expect(page.getByTestId('load-more-local')).toHaveCount(0);

  // Search finds a deck that is not on the first page.
  await page.getByTestId('list-search').fill('volcano');
  await expect(list.getByRole('link')).toHaveCount(1);
  await expect(list).toContainText('Deck 8 volcanoes');
  await page.getByTestId('list-search').fill('nothing like this');
  await expect(page.getByTestId('no-matches')).toBeVisible();
});

test('a long list of boards shows 20 at a time', async ({ page }) => {
  await seed(page, { 'chalkline:boards': items(23, 'board') });
  await page.goto('/boards');
  const rows = page.getByTestId('board-list').getByRole('listitem');
  await expect(rows).toHaveCount(20);
  await page.getByTestId('load-more-local').click();
  await expect(rows).toHaveCount(23);
});

test('Progress shows 10 journal entries and quiz scores at a time', async ({ page }) => {
  const now = Date.now();
  const journal = Array.from({ length: 13 }, (_, i) => ({
    id: `j${i}`,
    roomId: null,
    learned: `Entry number ${i + 1}`,
    hard: '',
    next: '',
    confidence: 3,
    shared: false,
    createdAt: now - i * 3_600_000,
  }));
  const results = {};
  for (let i = 0; i < 12; i++) {
    results[`quiz${i}`] = [
      {
        quizId: `quiz${i}`,
        title: `Quiz ${i + 1}`,
        score: 3,
        total: 5,
        percent: 60,
        dueAt: null,
        mode: 'homework',
        submittedAt: now - i * 3_600_000,
      },
    ];
  }
  await seed(page, { 'chalkline:journal': journal, 'chalkline:quiz-results': results });
  await page.goto('/dashboard');

  const entries = page.getByTestId('journal-entry');
  await expect(entries).toHaveCount(10);
  await expect(entries.first()).toContainText('Entry number 1');
  await page.getByTestId('more-entries').click();
  await expect(entries).toHaveCount(13);
  await expect(entries.last()).toContainText('Entry number 13');
  await expect(page.getByTestId('more-entries')).toHaveCount(0);

  const scores = page.getByTestId('result-row');
  await expect(scores).toHaveCount(10);
  await page.getByTestId('more-results').click();
  await expect(scores).toHaveCount(12);
});

test('a big deck draws 50 cards at a time', async ({ page }) => {
  await page.goto(`/d/e2epg${Date.now().toString(36)}`);
  await expect(page.getByTestId('card-count')).toHaveText('0 cards');
  await page.getByTestId('import-cards').click();
  await page
    .getByTestId('import-text')
    .fill(Array.from({ length: 60 }, (_, i) => `word${i + 1} - meaning${i + 1}`).join('\n'));
  await page.getByTestId('import-add').click();
  await expect(page.getByTestId('card-count')).toContainText('60 cards');

  const rows = page.getByTestId('card-row');
  await expect(rows).toHaveCount(50);
  await expect(page.getByTestId('more-cards-count')).toHaveText('Showing 50 of 60');
  await page.getByTestId('more-cards').click();
  await expect(rows).toHaveCount(60);
  await expect(page.getByTestId('more-cards')).toHaveCount(0);
});
