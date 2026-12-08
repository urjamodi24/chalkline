'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, CheckCircle2, XCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useIdentity } from '@/lib/identity';
import { saveResult } from '@/lib/results';
import { fetchQuiz, submitQuiz } from '@/lib/syncApi';
import { useNow } from '@/lib/useNow';
import PrivateNotice from '../PrivateNotice';
import PageLoader from '../Loader';
import QuestionInput, { isAnswered } from './QuestionInput';
import Picture from '../Picture';
import JournalForm from '../JournalForm';
import ThemeScope from '../theme/ThemeScope';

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

/**
 * Homework: answer every question, hand it in once, see the result.
 * The questions come from the server without their answers, and the server does the
 * marking, so nobody can read the answers or choose their own score. Signed-in students
 * hand in once. Guests who give their name hand in too (the tutor sees it under that
 * name); without a name it is a practice try. Guests only see right and wrong.
 */
export default function TakeQuiz({ quizId }) {
  const { status, user } = useAuth();
  const [identity, setIdentityName] = useIdentity();
  const [guestName, setGuestName] = useState(null); // null: not typed yet
  const [quiz, setQuiz] = useState(null); // { title, dueAt, questions, submitted, accounts }
  const [loadError, setLoadError] = useState(null);
  const [responses, setResponses] = useState({});
  const [result, setResult] = useState(null);
  const [submittedAt, setSubmittedAt] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const now = useNow();

  // Load once sign-in is known, so a student who already handed it in sees their result.
  useEffect(() => {
    if (status === 'loading') return;
    let cancelled = false;
    fetchQuiz(quizId).then(({ data, error: err, status: code }) => {
      if (cancelled) return;
      if (err) {
        setLoadError(code === 403 ? 'private' : err);
        return;
      }
      setQuiz(data);
      if (data.submitted) {
        setResult(data.submitted);
        setResponses(data.submitted.responses || {});
        setSubmittedAt(data.submitted.submittedAt);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [quizId, status]);

  if (loadError === 'private') return <PrivateNotice what="quiz" />;
  if (loadError) {
    return (
      <p className="mt-20 text-center text-stone-500" role="alert">
        {loadError}
      </p>
    );
  }
  if (!quiz) return <PageLoader label="Loading the quiz…" />;
  if (!quiz.questions.length) {
    return <p className="mt-20 text-center text-stone-500">This quiz has no questions yet.</p>;
  }

  const answered = quiz.questions.filter((q) => isAnswered(q, responses[q.id])).length;
  const signedIn = status === 'signedIn';
  // Guests can hand in under a name when the server keeps results (accounts are on).
  const asksName = !signedIn && quiz.accounts && status !== 'disabled';
  const name = (guestName ?? (asksName ? identity?.name : '') ?? '').trim();

  const submit = async () => {
    const missing = quiz.questions.length - answered;
    if (
      missing > 0 &&
      !window.confirm(
        `You have ${missing} unanswered ${missing === 1 ? 'question' : 'questions'}. Hand it in anyway?`,
      )
    ) {
      return;
    }
    setSending(true);
    setError(null);
    // The guest's name and browser id are kept, so boards and quizzes know them next time.
    const guest = asksName && name ? setIdentityName(name) : null;
    const { data, error: err } = await submitQuiz(
      quizId,
      responses,
      guest && { id: guest.id, name: guest.name },
    );
    setSending(false);
    if (err) {
      setError(err);
      return;
    }
    setResult(data);
    setSubmittedAt(data.submittedAt || Date.now());
    // Keep a copy in this browser for the progress page.
    saveResult(
      {
        quizId,
        title: quiz.title || 'Untitled quiz',
        score: data.score,
        total: data.total,
        percent: data.percent,
        dueAt: quiz.dueAt,
        mode: 'homework',
      },
      signedIn ? user.id : null,
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ThemeScope theme={quiz.theme} className="min-h-[calc(100dvh-4rem)]" data-testid="theme-scope">
      <main className="mx-auto w-full max-w-2xl px-6 pb-20">
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-stone-900">
          {quiz.title || 'Untitled quiz'}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-stone-500">
          <span>{quiz.questions.length} questions</span>
          <DueBadge dueAt={quiz.dueAt} at={submittedAt ?? now} />
          {asksName && !result && (
            <span>
              Add your name below to hand it in, or{' '}
              <Link
                href={`/login?next=/q/${quizId}/take`}
                className="font-medium text-indigo-600 hover:underline"
              >
                sign in
              </Link>
              .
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
            <p className="mt-2 text-sm text-indigo-800" data-testid="result-note">
              {result.saved || quiz.submitted
                ? signedIn
                  ? 'Handed in. Your tutor can see your answers and score.'
                  : `Handed in as ${name || 'a guest'}. Your tutor can see your answers and score.`
                : !quiz.accounts
                  ? 'Marked in this browser.'
                  : asksName && name
                    ? 'This was a practice try: guest answers cannot be kept yet, so sign in to hand it in to your tutor.'
                    : 'This was a practice try: add your name or sign in to hand it in to your tutor.'}
            </p>
          </section>
        )}

        <ol className="mt-6 grid gap-4">
          {quiz.questions.map((q, i) => {
            const r = result?.results?.[q.id];
            const answer = result?.answers?.[q.id];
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
                <Picture
                  image={q.image}
                  className="mb-3 max-h-72 max-w-full rounded-xl border border-stone-200"
                />
                <QuestionInput
                  q={q}
                  value={responses[q.id]}
                  onChange={(v) => setResponses({ ...responses, [q.id]: v })}
                  disabled={!!result || sending}
                />
                {r && !r.correct && answer && (
                  <p className="mt-3 text-sm text-stone-600">
                    Right answer: <strong>{answer}</strong>
                  </p>
                )}
              </li>
            );
          })}
        </ol>

        {error && (
          <p
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
            data-testid="submit-error"
          >
            {error}
          </p>
        )}

        {!result && asksName && (
          <label className="mt-6 block rounded-2xl border border-stone-200 bg-white p-4 text-sm text-stone-700 shadow-sm">
            <span className="font-medium">Your name</span>{' '}
            <span className="text-stone-500">so your tutor knows whose answers these are</span>
            <input
              value={guestName ?? identity?.name ?? ''}
              onChange={(e) => setGuestName(e.target.value)}
              maxLength={40}
              placeholder="e.g. Priya S."
              autoComplete="name"
              data-testid="guest-name"
              className="mt-2 w-full rounded-xl border border-stone-300 px-3 py-2 text-base outline-none focus:border-indigo-500"
            />
          </label>
        )}

        {!result && (
          <div className="mt-6 flex items-center justify-between gap-3">
            <span className="text-sm text-stone-500">
              {answered} of {quiz.questions.length} answered
            </span>
            <button
              type="button"
              onClick={submit}
              disabled={sending}
              data-testid="submit-quiz"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500 disabled:opacity-60"
            >
              {sending
                ? 'Handing in…'
                : signedIn || !quiz.accounts || name
                  ? 'Hand in'
                  : 'Check my answers'}
            </button>
          </div>
        )}

        {result && (
          <div className="mt-8">
            <JournalForm roomId={quizId} about="quiz" />
          </div>
        )}
      </main>
    </ThemeScope>
  );
}
