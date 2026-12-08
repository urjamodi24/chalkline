'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, ChevronDown, Download, RefreshCw, XCircle } from 'lucide-react';
import { quizResultsCsv, resultsFileName } from '@chalkline/shared';
import { useAuth } from '@/lib/auth';
import { fetchQuizResults } from '@/lib/syncApi';
import PageLoader from '../Loader';

const when = (ms) =>
  new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Local time as "2026-12-08 14:05", which spreadsheets read as a date and time. */
const sheetTime = (ms) => {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** Saves every attempt as a CSV file (made in the browser; nothing is sent anywhere). */
function downloadCsv(data) {
  // The byte order mark makes Excel read the file as UTF-8, so accents and names survive.
  const csv = `﻿${quizResultsCsv(data, { time: sheetTime })}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = resultsFileName(data.title);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** One student's attempt: a row with the score that opens to show every answer. */
function StudentAttempt({ attempt, questions }) {
  const percent = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
  return (
    <li data-testid="student-result">
      <details className="group rounded-2xl border border-stone-200 bg-white shadow-sm">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 p-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-stone-900">{attempt.name}</span>
            <span className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
              {attempt.mode === 'live' ? 'Live quiz' : 'Homework'} · {when(attempt.submittedAt)}
              {attempt.guest && (
                <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-stone-600">
                  guest
                </span>
              )}
              {attempt.late && (
                <span className="rounded-full bg-red-50 px-1.5 py-0.5 font-medium text-red-700">
                  late
                </span>
              )}
            </span>
          </span>
          <span className="text-right" data-testid="student-score">
            <span className="font-semibold text-stone-900">
              {attempt.score} / {attempt.total}
            </span>{' '}
            <span className="text-sm text-stone-500">({percent}%)</span>
          </span>
          <ChevronDown
            size={18}
            className="shrink-0 text-stone-400 transition group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <ol className="grid gap-3 border-t border-stone-100 p-4">
          {questions.map((q, i) => {
            const a = attempt.answers[q.id];
            return (
              <li key={q.id} className="flex gap-3 text-sm" data-testid="student-answer">
                {a?.correct ? (
                  <CheckCircle2
                    className="shrink-0 text-emerald-600"
                    size={20}
                    aria-label="Right"
                  />
                ) : (
                  <XCircle className="shrink-0 text-red-500" size={20} aria-label="Wrong" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-stone-500">
                    {i + 1}. {q.prompt}
                  </p>
                  <p className="mt-0.5 break-words font-medium text-stone-900">
                    {a?.text ? a.text : <span className="italic text-stone-400">No answer</span>}
                    {a && !a.correct && a.score > 0 && (
                      <span className="ml-2 text-xs font-normal text-amber-700">
                        {Math.round(a.score * 100)}% right
                      </span>
                    )}
                  </p>
                  {!a?.correct && (
                    <p className="mt-0.5 break-words text-stone-500">
                      Right answer: <span className="text-stone-700">{q.right}</span>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </details>
    </li>
  );
}

/**
 * The quiz maker's view of every attempt: how each question went across the class, and
 * each student's answers next to the right ones. The server checks who is asking.
 */
export default function QuizResults({ quizId }) {
  const { status } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: d, error: err } = await fetchQuizResults(quizId);
    setLoading(false);
    if (err) setError(err);
    else {
      setError(null);
      setData(d);
    }
  }, [quizId]);

  // Wait for sign-in, so the owner's token goes with the request.
  useEffect(() => {
    if (status === 'loading') return;
    // Loading from the server is the external system this effect syncs with.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [status, load]);

  if (error && !data) {
    return (
      <main className="mx-auto mt-16 max-w-md px-6 text-center" data-testid="results-error">
        <p className="text-stone-700">{error}</p>
        <Link
          href={`/q/${quizId}/take`}
          className="mt-4 inline-block font-medium text-indigo-600 hover:underline"
        >
          Take the quiz instead
        </Link>
      </main>
    );
  }
  if (!data) return <PageLoader label="Loading results…" />;

  const { questions, attempts } = data;
  const newestFirst = [...attempts].sort((a, b) => b.submittedAt - a.submittedAt);
  const average = attempts.length
    ? Math.round(
        (attempts.reduce((sum, a) => sum + (a.total ? a.score / a.total : 0), 0) /
          attempts.length) *
          100,
      )
    : 0;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6" data-testid="results-page">
      <Link
        href={`/q/${quizId}`}
        className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-stone-800"
      >
        <ArrowLeft size={16} /> Back to the quiz
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
            {data.title || 'Untitled quiz'}
          </h1>
          <p className="mt-1 text-stone-600" data-testid="results-summary">
            {attempts.length === 0
              ? 'No answers yet.'
              : `${attempts.length} ${attempts.length === 1 ? 'attempt' : 'attempts'} · average ${average}%`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {attempts.length > 0 && (
            <button
              type="button"
              onClick={() => downloadCsv(data)}
              data-testid="download-csv"
              className="flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
            >
              <Download size={16} /> Download CSV
            </button>
          )}
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50 disabled:opacity-60"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      {!data.accounts ? (
        <p className="mt-8 rounded-2xl border border-dashed border-stone-300 p-8 text-center text-stone-500">
          This copy of Chalkline does not keep results, so there is nothing to show.
        </p>
      ) : attempts.length === 0 ? (
        <p
          className="mt-8 rounded-2xl border border-dashed border-stone-300 p-8 text-center text-stone-500"
          data-testid="results-empty"
        >
          When students hand in the homework or finish a live quiz, their answers show here. Share
          the homework link from the quiz page, or run it live.
        </p>
      ) : (
        <>
          <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-stone-400">
            By question
          </h2>
          <ol className="mt-3 grid gap-2">
            {questions.map((q, i) => {
              const right = attempts.filter((a) => a.answers[q.id]?.correct).length;
              const share = right / attempts.length;
              return (
                <li
                  key={q.id}
                  className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
                  data-testid="question-summary"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 break-words font-medium text-stone-900">
                      <span className="text-stone-400">{i + 1}.</span> {q.prompt}
                    </p>
                    <span
                      className="shrink-0 text-sm font-semibold text-stone-700"
                      data-testid="question-right-count"
                    >
                      {right} of {attempts.length} right
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100"
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full rounded-full ${
                        share >= 0.7
                          ? 'bg-emerald-500'
                          : share >= 0.4
                            ? 'bg-amber-400'
                            : 'bg-red-400'
                      }`}
                      style={{ width: `${Math.round(share * 100)}%` }}
                    />
                  </div>
                  <p className="mt-2 break-words text-sm text-stone-500">
                    Right answer: <span className="text-stone-700">{q.right}</span>
                  </p>
                </li>
              );
            })}
          </ol>

          <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-stone-400">
            By student
          </h2>
          <ul className="mt-3 grid gap-2">
            {newestFirst.map((a) => (
              <StudentAttempt key={a.id} attempt={a} questions={questions} />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
