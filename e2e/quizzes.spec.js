import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** True when the web app has Supabase settings, from the environment or apps/web/.env.local. */
const supabaseConfigured = (() => {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return true;
  try {
    return /^NEXT_PUBLIC_SUPABASE_URL=\S+/m.test(readFileSync('apps/web/.env.local', 'utf8'));
  } catch {
    return false;
  }
})();

/** Builds a 5-question German quiz in the builder: one of each type, plus a second multiple choice. */
async function buildQuiz(page, quizId) {
  await page.goto(`/q/${quizId}`);
  await expect(page.getByTestId('question-count')).toHaveText('0 of 0 questions ready');
  await page.getByTestId('quiz-title').fill('German check');
  const card = () => page.getByTestId('question-card').last();

  await page.getByTestId('add-mcq').click();
  await card().getByLabel('Question', { exact: true }).fill('der Hund meansâ€¦');
  await card().getByLabel('Option 1', { exact: true }).fill('the cat');
  await card().getByLabel('Option 2', { exact: true }).fill('the dog');
  await card().getByLabel('Option 2 is the right answer').click();

  await page.getByTestId('add-truefalse').click();
  await card().getByLabel('Question', { exact: true }).fill('Katze is feminine');

  await page.getByTestId('add-gap').click();
  await card().getByLabel('Question', { exact: true }).fill('Ich ___ mÃ¼de.');
  await card().getByLabel('Answer', { exact: true }).fill('bin');

  await page.getByTestId('add-match').click();
  await card().getByLabel('Pair 1 left').fill('Haus');
  await card().getByLabel('Pair 1 right').fill('house');
  await card().getByLabel('Pair 2 left').fill('Baum');
  await card().getByLabel('Pair 2 right').fill('tree');

  await page.getByTestId('add-mcq').click();
  await card().getByLabel('Question', { exact: true }).fill('die Stadt meansâ€¦');
  await card().getByLabel('Option 1', { exact: true }).fill('the city');
  await card().getByLabel('Option 2', { exact: true }).fill('the state');

  await expect(page.getByTestId('question-count')).toHaveText('5 of 5 questions ready');
}

test('homework quiz is auto-graded', async ({ page }) => {
  const quizId = `hw${Date.now().toString(36)}`;
  await buildQuiz(page, quizId);

  await page.goto(`/q/${quizId}/take`);
  const qs = page.getByTestId('take-question');
  await expect(qs).toHaveCount(5);
  await qs.nth(0).getByTestId('option-1').click(); // right
  await qs.nth(1).getByTestId('option-false').click(); // wrong
  await qs.nth(2).getByTestId('gap-input').fill(' BIN '); // right, ignoring case and spaces
  await qs.nth(3).getByTestId('match-0').selectOption({ label: 'house' });
  await qs.nth(3).getByTestId('match-1').selectOption({ label: 'tree' }); // right
  await qs.nth(4).getByTestId('option-0').click(); // right
  await page.getByTestId('submit-quiz').click();

  await expect(page.getByTestId('quiz-result')).toContainText('4 / 5');
  await expect(page.getByTestId('quiz-result')).toContainText('80%');
  await expect(qs.nth(1)).toContainText('Right answer: True');
});

test('a tutor runs a 5-question live quiz and sees two students answer live', async ({
  browser,
}) => {
  // Live quizzes run over Supabase Realtime, so they need a Supabase project (not set up in CI).
  test.skip(!supabaseConfigured, 'needs Supabase settings in apps/web/.env.local');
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
