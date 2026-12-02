import { test, expect } from '@playwright/test';

test('make a shared deck and study it: Again comes back, Easy moves days out', async ({
  browser,
}) => {
  const deck = `e2e${Date.now().toString(36)}`;
  const tutor = await (await browser.newContext()).newPage();
  await tutor.goto(`/d/${deck}`);
  await expect(tutor.getByTestId('card-count')).toHaveText('0 cards');

  await tutor.getByTestId('deck-title').fill('German basics');
  for (const [front, back] of [
    ['der Hund', 'the dog'],
    ['die Katze', 'the cat'],
    ['das Haus', 'the house'],
  ]) {
    await tutor.getByTestId('new-front').fill(front);
    await tutor.getByTestId('new-back').fill(back);
    await tutor.getByTestId('new-back').press('Enter');
  }
  await expect(tutor.getByTestId('card-count')).toHaveText('3 cards');

  // A student opens the same link in another browser and sees the deck live.
  const student = await (await browser.newContext()).newPage();
  await student.goto(`/d/${deck}`);
  await expect(student.getByTestId('card-count')).toHaveText('3 cards');
  await expect(student.getByTestId('deck-title')).toHaveValue('German basics');

  await student.getByTestId('study').click();
  await expect(student.getByTestId('remaining')).toHaveText('3 left');
  await expect(student.getByTestId('card-front')).toHaveText('der Hund');

  // Again: the card goes back into this session.
  await student.keyboard.press('Space');
  await expect(student.getByTestId('card-back')).toHaveText('the dog');
  await expect(student.getByTestId('grade-easy')).toContainText('4 d');
  await student.getByTestId('grade-again').click();
  await expect(student.getByTestId('remaining')).toHaveText('3 left');

  // Easy and Good on the next two, with the keyboard.
  await expect(student.getByTestId('card-front')).toHaveText('die Katze');
  await student.keyboard.press('Space');
  await student.keyboard.press('4');
  await expect(student.getByTestId('card-front')).toHaveText('das Haus');
  await student.keyboard.press('Space');
  await student.keyboard.press('3');

  // The forgotten card comes back, then the session ends.
  await expect(student.getByTestId('card-front')).toHaveText('der Hund');
  await student.keyboard.press('Space');
  await student.keyboard.press('3');
  await expect(student.getByTestId('session-done')).toContainText('You reviewed 4 cards');
  await expect(student.getByTestId('session-done')).toContainText('Next review tomorrow');

  // Studying again right away finds nothing due: Easy is 4 days out, Good is 1 day out.
  await student.getByRole('button', { name: 'Check again' }).click();
  await expect(student.getByTestId('session-done')).toContainText('Nothing due right now');
});
