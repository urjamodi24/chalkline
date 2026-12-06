import { test, expect } from '@playwright/test';

async function addCards(page, cards) {
  for (const [front, back] of cards) {
    await page.getByTestId('new-front').fill(front);
    await page.getByTestId('new-back').fill(back);
    await page.getByTestId('new-back').press('Enter');
  }
}

test('a link that is not a Chalkline id says so instead of loading forever', async ({ page }) => {
  for (const path of ['/d/bad.id', '/q/has%20space', `/b/${'x'.repeat(80)}`]) {
    await page.goto(path);
    await expect(page.getByTestId('invalid-link')).toBeVisible();
  }
});

test('a card deleted during a study session is skipped', async ({ browser }) => {
  const deck = `ds${Date.now().toString(36)}`;
  const tutor = await (await browser.newContext()).newPage();
  await tutor.goto(`/d/${deck}`);
  await addCards(tutor, [
    ['eins', 'one'],
    ['zwei', 'two'],
    ['drei', 'three'],
  ]);
  await expect(tutor.getByTestId('card-count')).toHaveText('3 cards');

  const student = await (await browser.newContext()).newPage();
  await student.goto(`/d/${deck}`);
  await expect(student.getByTestId('card-count')).toHaveText('3 cards');
  await student.getByTestId('study').click();
  await expect(student.getByTestId('card-front')).toHaveText('eins');

  // The tutor deletes the second card while the student is on the first.
  tutor.once('dialog', (d) => d.accept());
  await tutor.getByTestId('card-row').nth(1).hover();
  await tutor.getByLabel('Delete card 2').click();
  await expect(tutor.getByTestId('card-count')).toHaveText('2 cards');

  await student.keyboard.press('Space');
  await student.keyboard.press('3');
  await expect(student.getByTestId('card-front')).toHaveText('drei');
  await student.keyboard.press('Space');
  await student.keyboard.press('3');
  await expect(student.getByTestId('session-done')).toContainText('You reviewed 2 cards');
});

test('deleting a card asks first', async ({ page }) => {
  await page.goto(`/d/dc${Date.now().toString(36)}`);
  await addCards(page, [['ja', 'yes']]);
  await expect(page.getByTestId('card-count')).toHaveText('1 card');
  page.once('dialog', (d) => d.dismiss());
  await page.getByTestId('card-row').hover();
  await page.getByLabel('Delete card 1').click();
  await expect(page.getByTestId('card-count')).toHaveText('1 card');
});

test('the speed round needs four different answers', async ({ page }) => {
  await page.goto(`/d/sp${Date.now().toString(36)}`);
  await addCards(page, [
    ['der Hund', 'dog'],
    ['the hound', 'Dog'],
    ['die Katze', 'cat'],
    ['das Haus', 'house'],
  ]);
  await expect(page.getByTestId('card-count')).toHaveText('4 cards');
  await page.getByTestId('games').click();
  await page.getByTestId('game-speed').click();
  await expect(page.getByTestId('game-needs-more')).toContainText('different answers');
});

test('sign-in is by email link only, with no Google button', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByTestId('email-input')).toBeVisible();
  await expect(page.getByText(/google/i)).toHaveCount(0);
});
