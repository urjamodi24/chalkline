import { test, expect } from '@playwright/test';

// Tours are off in automated browsers unless switched on (lib/tour.js), so other tests can
// click freely. These tests switch them on.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('chalkline:tours', 'on'));
});

test('a first-time visitor sees the board tour once, and can replay it from Help', async ({
  page,
}) => {
  const board = `e2etour${Date.now().toString(36)}`;
  await page.goto(`/b/${board}`);
  await page.getByTestId('name-input').fill('Newcomer');
  await page.getByTestId('name-submit').click();

  const tour = page.getByTestId('tour');
  await expect(tour).toContainText('Welcome to your board');
  await expect(tour).toContainText('1 of 6');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Your tools');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Draw');
  await tour.getByTestId('tour-skip').click();
  await expect(tour).toBeHidden();

  // Not again, on this board or a new one.
  await page.reload();
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  await page.waitForTimeout(1500);
  await expect(tour).toBeHidden();
  await page.goto(`/b/${board}x`);
  await expect(page.getByTestId('connection-status')).toHaveAttribute('data-connected', 'true');
  await page.waitForTimeout(1500);
  await expect(tour).toBeHidden();

  // Help → Take the tour again.
  // (By keyboard: in development the Next.js tools button covers that corner.)
  await page.getByRole('button', { name: 'Help and feedback' }).focus();
  await page.keyboard.press('Enter');
  await page.getByTestId('replay-tour').click();
  await expect(tour).toContainText('Welcome to your board');
  for (let i = 0; i < 5; i++) await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Replay the lesson');
  await tour.getByRole('button', { name: 'Done' }).click();
  await expect(tour).toBeHidden();
});

test('a new deck and a new quiz each get their own short tour', async ({ page }) => {
  await page.goto(`/d/e2etour${Date.now().toString(36)}`);
  const tour = page.getByTestId('tour');
  await expect(tour).toContainText('Your new deck');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Add cards');
  await page.keyboard.press('Escape');
  await expect(tour).toBeHidden();

  await page.goto(`/q/e2etour${Date.now().toString(36)}`);
  await expect(tour).toContainText('Your new quiz');
  await tour.getByTestId('tour-skip').click();
  await expect(tour).toBeHidden();
});

test('on a phone the tour only points at things on screen', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('chalkline:tours', 'on'));
  await page.goto(`/b/e2etour${Date.now().toString(36)}p`);
  await page.getByTestId('name-input').fill('Phone');
  await page.getByTestId('name-submit').click();
  const tour = page.getByTestId('tour');
  await expect(tour).toContainText('Welcome to your board');
  // Step through every step: each popover must sit inside the screen.
  const progress = (await tour.locator('.driver-popover-progress-text').textContent()) || '';
  const total = Number(progress.match(/of (\d+)/)?.[1]);
  expect(total).toBeGreaterThan(1);
  for (let step = 1; step <= total; step++) {
    // Wait for the step to be drawn before measuring it.
    await expect(tour).toContainText(`${step} of ${total}`);
    await expect(tour).toBeVisible();
    const box = await tour.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390 + 1);
    const name = step === total ? 'Done' : 'Next';
    await tour.getByRole('button', { name }).click();
  }
  await expect(tour).toBeHidden();
  await context.close();
});
