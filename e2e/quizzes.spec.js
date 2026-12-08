import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { syncStatus } from './helpers.js';

/** Builds a 5-question German quiz in the builder: one of each type, plus a second multiple choice. */
async function buildQuiz(page, quizId) {
  await page.goto(`/q/${quizId}`);
  await expect(page.getByTestId('question-count')).toHaveText('0 of 0 questions ready');
  await page.getByTestId('quiz-title').fill('German check');
  const card = () => page.getByTestId('question-card').last();

  await page.getByTestId('add-mcq').click();
  await card().getByLabel('Question', { exact: true }).fill('der Hund means…');
  await card().getByLabel('Option 1', { exact: true }).fill('the cat');
  await card().getByLabel('Option 2', { exact: true }).fill('the dog');
  await card().getByLabel('Option 2 is the right answer').click();

  await page.getByTestId('add-truefalse').click();
  await card().getByLabel('Question', { exact: true }).fill('Katze is feminine');

  await page.getByTestId('add-gap').click();
  await card().getByLabel('Question', { exact: true }).fill('Ich ___ müde.');
  await card().getByLabel('Answer', { exact: true }).fill('bin');

  await page.getByTestId('add-match').click();
  await card().getByLabel('Pair 1 left').fill('Haus');
  await card().getByLabel('Pair 1 right').fill('house');
  await card().getByLabel('Pair 2 left').fill('Baum');
  await card().getByLabel('Pair 2 right').fill('tree');

  await page.getByTestId('add-mcq').click();
  await card().getByLabel('Question', { exact: true }).fill('die Stadt means…');
  await card().getByLabel('Option 1', { exact: true }).fill('the city');
  await card().getByLabel('Option 2', { exact: true }).fill('the state');

  await expect(page.getByTestId('question-count')).toHaveText('5 of 5 questions ready');
  // Give the last edit time to reach the sync server before another page reads the quiz.
  await page.waitForTimeout(1000);
}

test('homework quiz is marked by the server', async ({ page }) => {
  const { accounts } = await syncStatus();
  const quizId = `hw${Date.now().toString(36)}`;
  await buildQuiz(page, quizId);

  await page.goto(`/q/${quizId}/take`);
  const qs = page.getByTestId('take-question');
  await expect(qs).toHaveCount(5);
  // The page never receives the answers before handing in.
  await expect(page.getByText('Right answer')).toHaveCount(0);

  await qs.nth(0).getByTestId('option-1').click(); // right
  await qs.nth(1).getByTestId('option-false').click(); // wrong
  await qs.nth(2).getByTestId('gap-input').fill(' BIN '); // right, ignoring case and spaces
  await qs.nth(3).getByTestId('match-0').selectOption({ label: 'house' });
  await qs.nth(3).getByTestId('match-1').selectOption({ label: 'tree' }); // right
  await qs.nth(4).getByTestId('option-0').click(); // right
  await page.getByTestId('submit-quiz').click();

  await expect(page.getByTestId('quiz-result')).toContainText('4 / 5');
  await expect(page.getByTestId('quiz-result')).toContainText('80%');
  await expect(qs.nth(1).getByLabel('Wrong')).toBeVisible();
  if (accounts) {
    // A guest's practice try shows right or wrong, but not the answers.
    await expect(page.getByTestId('result-note')).toContainText('practice try');
    await expect(page.getByText('Right answer')).toHaveCount(0);
  } else {
    await expect(qs.nth(1)).toContainText('Right answer: True');
  }

  // A journal entry can be written straight after the quiz.
  const journal = page.getByTestId('journal-form');
  await expect(journal).toContainText('How did this quiz go?');
  await journal.getByTestId('journal-hard').fill('True or false questions');
  await journal.getByTestId('journal-save').click();
  await expect(page.getByTestId('journal-saved')).toContainText('kept in this browser');
});

test('handing in with unanswered questions asks first', async ({ page }) => {
  const quizId = `hu${Date.now().toString(36)}`;
  await buildQuiz(page, quizId);
  await page.goto(`/q/${quizId}/take`);
  await expect(page.getByTestId('take-question')).toHaveCount(5);
  await page.getByTestId('take-question').nth(0).getByTestId('option-1').click();

  // Say no: nothing is handed in.
  page.once('dialog', (d) => {
    expect(d.message()).toContain('4 unanswered questions');
    d.dismiss();
  });
  await page.getByTestId('submit-quiz').click();
  await expect(page.getByTestId('quiz-result')).toHaveCount(0);

  // Say yes: it is marked.
  page.once('dialog', (d) => d.accept());
  await page.getByTestId('submit-quiz').click();
  await expect(page.getByTestId('quiz-result')).toContainText('1 / 5');
});

test('a tutor runs a 5-question live quiz and sees two students answer live', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const quizId = `lv${Date.now().toString(36)}`;
  const tutor = await (await browser.newContext()).newPage();
  await buildQuiz(tutor, quizId);
  await tutor.getByTestId('run-live').click();
  await expect(tutor.getByTestId('host-start')).toBeEnabled();

  const join = async (name) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`/q/${quizId}/live`);
    await page.getByTestId('name-input').fill(name);
    await page.getByTestId('name-submit').click();
    await expect(page.getByTestId('live-waiting')).toContainText('You are in');
    return page;
  };
  const anna = await join('Anna');
  const ben = await join('Ben');
  await expect(tutor.getByTestId('student-row')).toHaveCount(2);

  await tutor.getByTestId('host-start').click();

  // Question by question: both students answer, the tutor sees each answer arrive.
  const steps = [
    [(p) => p.getByTestId('option-1').click(), (p) => p.getByTestId('option-0').click()],
    [(p) => p.getByTestId('option-true').click(), (p) => p.getByTestId('option-true').click()],
    [(p) => p.getByTestId('gap-input').fill('bin'), (p) => p.getByTestId('gap-input').fill('bist')],
    [
      async (p) => {
        await p.getByTestId('match-0').selectOption({ label: 'house' });
        await p.getByTestId('match-1').selectOption({ label: 'tree' });
      },
      async (p) => {
        await p.getByTestId('match-0').selectOption({ label: 'tree' });
        await p.getByTestId('match-1').selectOption({ label: 'house' });
      },
    ],
    [(p) => p.getByTestId('option-0').click(), (p) => p.getByTestId('option-0').click()],
  ];
  for (let i = 0; i < steps.length; i++) {
    await expect(tutor.getByTestId('host-progress')).toHaveText(`Question ${i + 1} of 5`);
    for (const [j, student] of [anna, ben].entries()) {
      await expect(student.getByTestId('live-prompt')).toBeVisible();
      await steps[i][j](student);
      await student.getByTestId('send-answer').click();
      await expect(student.getByTestId('answer-sent')).toBeVisible();
      await expect(tutor.getByTestId('answered-count')).toHaveText(`${j + 1} of 2 answered`);
    }
    if (i < steps.length - 1) await tutor.getByTestId('host-next').click();
  }
  await tutor.getByTestId('host-finish').click();

  // Anna got everything right; Ben got questions 2 and 5.
  await expect(anna.getByTestId('live-score')).toContainText('5 / 5');
  await expect(ben.getByTestId('live-score')).toContainText('2 / 5');
  await expect(tutor.getByTestId('student-list')).toContainText('5/5');
  await expect(tutor.getByTestId('student-list')).toContainText('2/5');
});

test('a live quiz survives the tutor and a student refreshing', async ({ browser }) => {
  test.setTimeout(120_000);
  const quizId = `lr${Date.now().toString(36)}`;
  const tutor = await (await browser.newContext()).newPage();
  await buildQuiz(tutor, quizId);
  await tutor.getByTestId('run-live').click();

  const student = await (await browser.newContext()).newPage();
  await student.goto(`/q/${quizId}/live`);
  await student.getByTestId('name-input').fill('Cleo');
  await student.getByTestId('name-submit').click();
  await expect(tutor.getByTestId('student-row')).toHaveCount(1);
  await tutor.getByTestId('host-start').click();

  await student.getByTestId('option-1').click();
  await student.getByTestId('send-answer').click();
  await expect(tutor.getByTestId('answered-count')).toHaveText('1 of 1 answered');

  // The tutor refreshes: still on question 1, with the answer counted.
  await tutor.reload();
  await expect(tutor.getByTestId('host-progress')).toHaveText('Question 1 of 5');
  await expect(tutor.getByTestId('answered-count')).toHaveText('1 of 1 answered');

  // The student refreshes: their answer is still there and cannot be sent twice.
  await student.reload();
  await expect(student.getByTestId('answer-sent')).toBeVisible();

  // Skip the rest: Finish appears on the last question.
  for (let i = 2; i <= 5; i++) {
    await tutor.getByTestId('host-next').click();
    await expect(tutor.getByTestId('host-progress')).toHaveText(`Question ${i} of 5`);
  }
  await tutor.getByTestId('host-finish').click();
  await expect(student.getByTestId('live-score')).toContainText('1 / 5');
});

test('only the person who made a quiz can edit or host it', async ({ browser }) => {
  const { keys } = await syncStatus();
  test.skip(!keys, 'room keys need migration 0004 on the sync server database');
  const quizId = `ow${Date.now().toString(36)}`;
  const tutor = await (await browser.newContext()).newPage();
  await buildQuiz(tutor, quizId);

  const student = await (await browser.newContext()).newPage();
  await student.goto(`/q/${quizId}`);
  await expect(student.getByTestId('private-notice')).toBeVisible();
  // The homework page still works for them.
  await student.goto(`/q/${quizId}/take`);
  await expect(student.getByTestId('take-question')).toHaveCount(5);
});

test('choose-all, put-in-order and number questions are built and marked', async ({ page }) => {
  const quizId = `nt${Date.now().toString(36)}`;
  await page.goto(`/q/${quizId}`);
  await expect(page.getByTestId('question-count')).toHaveText('0 of 0 questions ready');
  const card = () => page.getByTestId('question-card').last();

  await page.getByTestId('add-multi').click();
  await card().getByLabel('Question', { exact: true }).fill('Which are prime?');
  for (const [i, text] of ['2', '4', '5'].entries()) {
    await card()
      .getByLabel(`Option ${i + 1}`, { exact: true })
      .fill(text);
  }
  await card().getByLabel('Option 1 is right').click();
  await card().getByLabel('Option 3 is right').click();

  await page.getByTestId('add-order').click();
  for (const [i, text] of ['one', 'two', 'three'].entries()) {
    await card()
      .getByLabel(`Item ${i + 1}`, { exact: true })
      .fill(text);
  }

  await page.getByTestId('add-number').click();
  await card().getByLabel('Question', { exact: true }).fill('Half of 7?');
  await card().getByLabel('Answer', { exact: true }).fill('3.5');
  await expect(page.getByTestId('question-count')).toHaveText('3 of 3 questions ready');
  await page.waitForTimeout(1000);

  await page.goto(`/q/${quizId}/take`);
  const qs = page.getByTestId('take-question');
  await expect(qs).toHaveCount(3);
  await qs.nth(0).getByTestId('option-0').click();
  await qs.nth(0).getByTestId('option-2').click();

  // Sort the shuffled items with the arrows.
  const order = qs.nth(1);
  for (const [target, text] of ['one', 'two'].entries()) {
    let items = await order.getByTestId('order-item').allInnerTexts();
    let at = items.findIndex((t) => t.includes(text));
    while (at > target) {
      await order.getByTestId(`order-up-${at}`).click();
      at -= 1;
    }
  }
  await qs.nth(2).getByTestId('number-input').fill('3,5');
  await page.getByTestId('submit-quiz').click();
  await expect(page.getByTestId('quiz-result')).toContainText('3 / 3');
});

test("the tutor sees each student's answers on the results page", async ({ browser }) => {
  const { accounts, guestResults } = await syncStatus();
  test.skip(!accounts, 'results are only kept when the sync server has a database');
  const quizId = `rs${Date.now().toString(36)}`;
  const tutor = await (await browser.newContext()).newPage();
  await buildQuiz(tutor, quizId);
  await tutor.getByTestId('quiz-results-link').click();
  await tutor.waitForURL(`**/q/${quizId}/results`);
  await expect(tutor.getByTestId('results-empty')).toBeVisible();

  // A guest hands it in under their name.
  const student = await (await browser.newContext()).newPage();
  await student.goto(`/q/${quizId}/take`);
  const qs = student.getByTestId('take-question');
  await expect(qs).toHaveCount(5);
  await qs.nth(0).getByTestId('option-1').click(); // right
  await qs.nth(1).getByTestId('option-false').click(); // wrong
  await qs.nth(2).getByTestId('gap-input').fill('bist'); // wrong
  await qs.nth(3).getByTestId('match-0').selectOption({ label: 'house' });
  await qs.nth(3).getByTestId('match-1').selectOption({ label: 'tree' }); // right
  await qs.nth(4).getByTestId('option-1').click(); // wrong
  await student.getByTestId('guest-name').fill('Priya');
  await expect(student.getByTestId('submit-quiz')).toHaveText('Hand in');
  await student.getByTestId('submit-quiz').click();
  await expect(student.getByTestId('quiz-result')).toContainText('2 / 5');
  await expect(student.getByTestId('result-note')).toContainText(
    guestResults ? 'Handed in as Priya' : 'guest answers cannot be kept yet',
  );
  // Guests are never shown the right answers, handed in or not.
  await expect(student.getByText('Right answer')).toHaveCount(0);

  // Students cannot open the results.
  await student.goto(`/q/${quizId}/results`);
  await expect(student.getByTestId('results-error')).toContainText('Only the person who made');

  await tutor.getByRole('button', { name: 'Refresh' }).click();
  if (!guestResults) {
    // Migration 0006 not run: the guest's try is not kept, and they are told so.
    await expect(tutor.getByTestId('results-empty')).toBeVisible();
    return;
  }
  await expect(tutor.getByTestId('results-summary')).toContainText('1 attempt');
  await expect(tutor.getByTestId('question-right-count').nth(0)).toHaveText('1 of 1 right');
  await expect(tutor.getByTestId('question-right-count').nth(2)).toHaveText('0 of 1 right');
  const row = tutor.getByTestId('student-result');
  await expect(row).toContainText('Priya');
  await expect(row).toContainText('guest');
  await expect(row.getByTestId('student-score')).toContainText('2 / 5');
  await row.locator('summary').click();
  const gapAnswer = row.getByTestId('student-answer').nth(2);
  await expect(gapAnswer).toContainText('bist');
  await expect(gapAnswer).toContainText('Right answer: bin');
  await expect(row.getByTestId('student-answer').nth(3)).toContainText('Haus = house, Baum = tree');

  // The tutor downloads every answer as a spreadsheet.
  const [download] = await Promise.all([
    tutor.waitForEvent('download'),
    tutor.getByTestId('download-csv').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-results-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = readFileSync(await download.path(), 'utf8');
  const lines = csv.replace(/^﻿/, '').split('\r\n');
  expect(lines).toHaveLength(3); // header, right answers, Priya
  expect(lines[0]).toContain('"Q3 ');
  expect(lines[1]).toMatch(/^"Right answer"/);
  expect(lines[2]).toMatch(/^"Priya","yes","homework",/);
  expect(lines[2]).toContain('"bist",0');
});
