import { test, expect } from '@playwright/test';

/**
 * Mobile layout checks. Each page is opened at two common phone widths and checked for
 * content wider than the screen (sideways scrolling or cut-off buttons). The main flows
 * (draw on a board, add and study cards, build and take a quiz) are then run on a phone.
 * Screenshots go to test-results/mobile/.
 */

const PHONES = [
  { name: 'small-android', width: 360, height: 740 },
  { name: 'iphone', width: 390, height: 844 },
];

const PAGES = [
  '/',
  '/login',
  '/boards',
  '/decks',
  '/quizzes',
  '/dashboard',
  '/templates',
  '/templates/biology-cell',
  `/b/mob${Date.now().toString(36)}`,
  `/d/mob${Date.now().toString(36)}`,
  `/d/mob${Date.now().toString(36)}/games`,
  `/q/mob${Date.now().toString(36)}`,
  `/q/mob${Date.now().toString(36)}/take`,
];

/** Elements that stick out past the right edge of the screen, outside any sideways scroller. */
async function overflowReport(page, width) {
  return page.evaluate((width) => {
    // On a phone the browser widens the page to fit anything too wide (and zooms out), so
    // compare with the phone's real width, not window.innerWidth.
    const pageWidth = document.scrollingElement.scrollWidth;
    const clipped = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (p === document.body || p === document.documentElement) return false;
        // A sideways scroller (like the board toolbar) is fine.
        if (['auto', 'scroll'].includes(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const offenders = [];
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      if (r.right > width + 1 && !clipped(el)) {
        const label =
          el.getAttribute('data-testid') ||
          el.getAttribute('aria-label') ||
          (el.textContent || '').trim().slice(0, 40);
        offenders.push(`${el.tagName.toLowerCase()} "${label}" right=${Math.round(r.right)}`);
      }
    }
    return { width, pageWidth, offenders: offenders.slice(0, 8) };
  }, width);
}

for (const phone of PHONES) {
  test.describe(`${phone.name} ${phone.width}px`, () => {
    test.use({
      viewport: { width: phone.width, height: phone.height },
      isMobile: true,
      hasTouch: true,
    });

    for (const path of PAGES) {
      test(`no sideways overflow on ${path.replace(/mob[a-z0-9]+/, '<id>')}`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState('networkidle').catch(() => {});
        // The board asks for a name first.
        const nameInput = page.getByTestId('name-input');
        if (await nameInput.isVisible().catch(() => false)) {
          await nameInput.fill('Phone');
          await page.getByTestId('name-submit').click();
        }
        await page.waitForTimeout(500);
        const slug = path.replace(/mob[a-z0-9]+/, 'id').replace(/\//g, '_') || '_root';
        await page.screenshot({
          path: `test-results/mobile/${phone.name}${slug}.png`,
          fullPage: true,
        });
        const report = await overflowReport(page, phone.width);
        expect(
          { pageWidth: report.pageWidth, offenders: report.offenders },
          `content wider than ${phone.width}px`,
        ).toEqual({ pageWidth: phone.width, offenders: [] });
      });
    }
  });
}

test.describe('phone flows (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the landing menu opens on a phone', async ({ page }) => {
    await page.goto('/');
    const menu = page.getByTestId('landing-menu');
    await expect(menu).toBeVisible();
    await menu.click();
    await expect(page.getByRole('link', { name: /boards/i }).first()).toBeVisible();
  });

  test('the app menu reaches every section on a phone', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByTestId('app-menu').tap();
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const name of ['Boards', 'Flashcards', 'Quizzes', 'Templates', 'Progress']) {
      await expect(nav.getByRole('link', { name })).toBeInViewport();
    }
    await expect(nav.getByRole('link', { name: 'Progress' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await nav.getByRole('link', { name: 'Boards' }).tap();
    await page.waitForURL(/\/boards$/);
    await expect(nav).toHaveCount(0); // the menu closes after choosing
  });

  test('draw on a board with a finger, and the drawing is still there after reload', async ({
    page,
  }) => {
    const room = `mobb${Date.now().toString(36)}`;
    await page.goto(`/b/${room}`);
    await page.getByTestId('name-input').fill('Phone');
    await page.getByTestId('name-submit').click();
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');

    // A touch drag across the middle of the canvas.
    const canvas = page.getByTestId('board-canvas');
    const box = await canvas.boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // Real touch input through the browser's DevTools protocol (Chromium only).
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      });
    await touch('touchStart', cx - 60, cy);
    for (let i = 1; i <= 10; i++) await touch('touchMove', cx - 60 + i * 12, cy + i * 3);
    await touch('touchEnd');
    await expect.poll(() => canvas.getAttribute('data-mark-count')).toBe('1');

    // The toolbar's main tools can be reached on a phone.
    // Text, shapes and notes are one swipe along the bar.
    for (const tool of ['undo', 'redo', 'tool-select', 'tool-pen', 'tool-eraser']) {
      await expect(page.getByTestId(tool), `${tool} on screen`).toBeInViewport();
    }

    await page.waitForTimeout(2000); // the server saves after a short pause
    await page.reload();
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
    await expect.poll(() => canvas.getAttribute('data-mark-count')).toBe('1');
  });

  test('a guest board shows up in My boards', async ({ page }) => {
    const room = `mobl${Date.now().toString(36)}`;
    await page.goto(`/b/${room}`);
    await page.getByTestId('name-input').fill('Phone');
    await page.getByTestId('name-submit').click();
    await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
    await page.goto('/boards');
    const row = page.locator(`[data-testid="board-row"]:has(a[href="/b/${room}"])`);
    await expect(row).toBeVisible();
    await expect(row).toContainText('In this browser');

    // Removing it from the list keeps the board itself.
    await row.getByLabel('Remove from this list').tap();
    await expect(row).toHaveCount(0);
  });

  test('add cards and study them on a phone', async ({ page }) => {
    await page.goto(`/d/mobd${Date.now().toString(36)}`);
    for (const [front, back] of [
      ['eins', 'one'],
      ['zwei', 'two'],
    ]) {
      await page.getByTestId('new-front').fill(front);
      await page.getByTestId('new-back').fill(back);
      await page.getByTestId('new-back').press('Enter');
    }
    await expect(page.getByTestId('card-count')).toHaveText('2 cards');
    await page.getByTestId('study').tap({ timeout: 10_000 });
    await expect(page.getByTestId('card-front')).toBeInViewport();
    await page.getByTestId('card-front').tap();
    await page.screenshot({ path: 'test-results/mobile/flow-study.png' });
  });

  test('build and take a quiz on a phone', async ({ page }) => {
    const quizId = `mobq${Date.now().toString(36)}`;
    await page.goto(`/q/${quizId}`);
    await page.getByTestId('quiz-title').fill('Phone quiz');
    await page.getByTestId('add-truefalse').tap();
    const card = page.getByTestId('question-card').last();
    await card.getByRole('textbox').first().fill('The sky is blue');
    await page.screenshot({ path: 'test-results/mobile/flow-quiz-builder.png', fullPage: true });
    await expect(page.getByTestId('question-count')).toContainText('1 of 1');

    await page.goto(`/q/${quizId}/take`);
    await expect(page.getByTestId('take-question')).toHaveCount(1);
    await expect(page.getByTestId('submit-quiz')).toBeVisible();
  });
});

test.describe('quiz results on a phone (360px)', () => {
  test.use({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });

  // The server reply is stubbed here, so the page can be checked with attempts in it even
  // where guest results are not switched on. quizzes.spec.js covers the real server.
  const reply = {
    title: 'German check',
    accounts: true,
    questions: [
      { id: 'a', type: 'mcq', prompt: 'der Hund means…', right: 'the dog' },
      { id: 'b', type: 'match', prompt: 'Match them', right: 'Haus = house, Baum = tree' },
    ],
    attempts: [
      {
        id: 'r1',
        name: 'Priya Shah',
        guest: true,
        mode: 'homework',
        submittedAt: Date.parse('2026-12-07T09:00:00Z'),
        late: true,
        score: 1.5,
        total: 2,
        answers: {
          a: { text: 'the dog', correct: true, score: 1 },
          b: { text: 'Haus = house, Baum = house', correct: false, score: 0.5 },
        },
      },
      {
        id: 'r2',
        name: 'Ben',
        guest: false,
        mode: 'live',
        submittedAt: Date.parse('2026-12-07T10:00:00Z'),
        late: false,
        score: 0,
        total: 2,
        answers: {
          a: { text: '', correct: false, score: 0 },
          b: { text: '', correct: false, score: 0 },
        },
      },
    ],
  };

  test('every answer is shown, and the page fits the screen', async ({ page }) => {
    await page.route('**/api/quiz/*/results', (route) => route.fulfill({ json: reply }));
    await page.goto(`/q/mobr${Date.now().toString(36)}/results`);
    await expect(page.getByTestId('results-summary')).toHaveText('2 attempts · average 38%');
    await expect(page.getByTestId('question-right-count')).toHaveText([
      '1 of 2 right',
      '0 of 2 right',
    ]);
    const priya = page.getByTestId('student-result').filter({ hasText: 'Priya Shah' });
    await expect(priya).toContainText('late');
    await priya.locator('summary').tap();
    await expect(priya.getByTestId('student-answer').nth(1)).toContainText(
      'Haus = house, Baum = house',
    );
    await expect(priya.getByTestId('student-answer').nth(1)).toContainText('50% right');
    await expect(priya.getByTestId('student-answer').nth(1)).toContainText(
      'Right answer: Haus = house, Baum = tree',
    );
    const ben = page.getByTestId('student-result').filter({ hasText: 'Ben' });
    await ben.locator('summary').tap();
    await expect(ben.getByTestId('student-answer').first()).toContainText('No answer');
    await page.screenshot({ path: 'test-results/mobile/flow-quiz-results.png', fullPage: true });
    const report = await overflowReport(page, 360);
    expect(report.offenders).toEqual([]);
  });
});
