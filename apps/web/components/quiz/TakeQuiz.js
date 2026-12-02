'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarClock, CheckCircle2, XCircle } from 'lucide-react';
import { gradeQuiz } from '@chalkline/shared';
import { useQuiz } from '@/lib/useQuiz';
import { useAuth } from '@/lib/auth';
import { saveResult } from '@/lib/results';
import { useNow } from '@/lib/useNow';
import PrivateNotice from '../PrivateNotice';
import QuestionInput, { rightAnswer } from './QuestionInput';

function DueBadge({ dueAt, at }) {
  if (!dueAt) return null;
  const late = at > dueAt;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        late ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'
      }`}
      data-testid="due-badge"
    >
      <CalendarClock size={14} />
      {late ? 'Late: was due' : 'Due'}{' '}
      {new Date(dueAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
    </span>
  );
}

/** Homework: answer every question, submit once, see the auto-graded result. */
export default function TakeQuiz({ quizId }) {
  const quiz = useQuiz(quizId);
  const { status, user } = useAuth();
  const [responses, setResponses] = useState({});
  const [result, setResult] = useState(null);
  const [submittedAt, setSubmittedAt] = useState(null);
  const now = useNow();

  if (quiz.denied) return <PrivateNotice what="quiz" />;
  if (!quiz.ready) return <p className="mt-20 text-center text-stone-500">Loading the quiz…</p>;
  if (!quiz.questions.length) {
    return <p className="mt-20 text-center text-stone-500">This quiz has no questions yet.</p>;
  }

  const answered = quiz.questions.filter((q) => {
    const r = responses[q.id];
    if (q.type === 'match')
      return r && Object.values(r).filter((v) => v !== undefined).length === q.pairs.length;
    return r !== undefined && r !== '';
  }).length;

  const submit = async () => {
    const graded = gradeQuiz(quiz.questions, responses, quiz.settings);
    const now = Date.now();
    setResult(graded);
    setSubmittedAt(now);
    await saveResult(
      {
        quizId,
        title: quiz.title || 'Untitled quiz',
        score: graded.score,
        total: graded.total,
        percent: graded.percent,
        responses,
        dueAt: quiz.settings.dueAt,
        mode: 'homework',
      },
      status === 'signedIn' ? user.id : null,
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="mx-auto w-full max-w-2xl px-6 pb-20">
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-stone-900">
        {quiz.title || 'Untitled quiz'}
      </h1>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-stone-500">
        <span>{quiz.questions.length} questions</span>
        <DueBadge dueAt={quiz.settings.dueAt} at={submittedAt ?? now} />
        {status !== 'signedIn' && status !== 'disabled' && (
          <span>
            <Link
              href={`/login?next=/q/${quizId}/take`}
              className="font-medium text-indigo-600 hover:underline"
            >
              Sign in
            </Link>{' '}
            so your tutor sees your score.
          </span>
        )}
      </div>

      {result && (
        <section
          className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50 p-5"
          data-testid="quiz-result"
        >
          <p className="text-sm font-medium text-indigo-700">Your score</p>
          <p className="text-4xl font-semibold text-indigo-950">
            {result.score} / {result.total}{' '}
            <span className="text-2xl text-indigo-700">({result.percent}%)</span>
          </p>
        </section>
      )}

      <ol className="mt-6 grid gap-4">
        {quiz.questions.map((q, i) => {
          const r = result?.results[q.id];
          return (
            <li
              key={q.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              data-testid="take-question"
            >
              <p className="mb-3 flex items-start gap-2 font-medium text-stone-900">
                <span className="text-stone-400">{i + 1}.</span>
                <span className="flex-1 whitespace-pre-wrap">{q.prompt}</span>
                {r &&
                  (r.correct ? (
                    <CheckCircle2
                      className="shrink-0 text-emerald-600"
                      size={22}
                      aria-label="Right"
                    />
                  ) : (
                    <XCircle className="shrink-0 text-red-500" size={22} aria-label="Wrong" />
                  ))}
              </p>
              <QuestionInput
                q={q}
                value={responses[q.id]}
                onChange={(v) => setResponses({ ...responses, [q.id]: v })}
                disabled={!!result}
              />
              {r && !r.correct && (
                <p className="mt-3 text-sm text-stone-600">
                  Right answer: <strong>{rightAnswer(q)}</strong>
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {!result && (
        <div className="mt-6 flex items-center justify-between gap-3">
          <span className="text-sm text-stone-500">
            {answered} of {quiz.questions.length} answered
          </span>
          <button
            type="button"
            onClick={submit}
            data-testid="submit-quiz"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500"
          >
            Submit
          </button>
        </div>
      )}
    </main>
  );
}
