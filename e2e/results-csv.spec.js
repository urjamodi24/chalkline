import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * The CSV download on a quiz's results page. The results come from a stand-in for the sync
 * server here, so this runs whether or not the database keeps guests' results.
 */
const RESULTS = {
  title: 'Volcanoes: week 3',
  accounts: true,
  questions: [
    { id: 'q1', type: 'mc', prompt: 'Hottest lava?', right: 'Basalt' },
    { id: 'q2', type: 'gap', prompt: 'A volcano that may erupt again is ___', right: 'dormant' },
  ],
  attempts: [
    {
      id: 'a1',
      name: 'Zoë, "the expert"',
      guest: false,
      mode: 'homework',
      submittedAt: Date.UTC(2026, 11, 8, 9, 0),
      late: false,
      score: 2,
      total: 2,
      answers: {
        q1: { text: 'Basalt', correct: true, score: 1 },
        q2: { text: 'dormant', correct: true, score: 1 },
      },
    },
    {
      id: 'a2',
      name: 'Sam',
      guest: true,
      mode: 'live',
      submittedAt: Date.UTC(2026, 11, 8, 10, 0),
      late: true,
      score: 0,
      total: 2,
      answers: { q1: { text: '=HYPERLINK("http://evil.example","click")', correct: false } },
    },
  ],
};

test('the quiz maker downloads every answer as a CSV file', async ({ page }) => {
  await page.route('**/api/quiz/*/results', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(RESULTS) }),
  );
  await page.goto(`/q/e2ecsv${Date.now().toString(36)}/results`);
  await expect(page.getByTestId('results-summary')).toContainText('2 attempts');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('download-csv').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^volcanoes-week-3-results-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = readFileSync(await download.path(), 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff); // so Excel reads it as UTF-8
  const lines = csv.slice(1).split('\r\n');
  expect(lines).toHaveLength(4);
  expect(lines[0]).toBe(
    '"Name","Guest","Mode","Handed in","Late","Score","Out of","Percent","Q1 Hottest lava?","Q1 mark","Q2 A volcano that may erupt again is ___","Q2 mark"',
  );
  expect(lines[1]).toBe('"Right answer","","","","","","","","Basalt",1,"dormant",1');
  expect(lines[2]).toMatch(
    /^"Zoë, ""the expert""","no","homework","2026-12-08 \d\d:\d\d","no",2,2,100,"Basalt",1,"dormant",1$/,
  );
  // A student's answer that looks like a formula is written as text.
  expect(lines[3]).toContain(`"'=HYPERLINK(""http://evil.example"",""click"")",0,"",0`);
  expect(lines[3]).toMatch(/^"Sam","yes","live",".*","yes",0,2,0,/);
});

test('there is no download while nobody has answered', async ({ page }) => {
  await page.route('**/api/quiz/*/results', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...RESULTS, attempts: [] }),
    }),
  );
  await page.goto(`/q/e2ecsv${Date.now().toString(36)}e/results`);
  await expect(page.getByTestId('results-empty')).toBeVisible();
  await expect(page.getByTestId('download-csv')).toHaveCount(0);
});
