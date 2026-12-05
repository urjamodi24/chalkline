'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CheckCircle2, Copy, RotateCcw, Users, XCircle } from 'lucide-react';
import { useLiveQuiz } from '@/lib/useLiveQuiz';
import PrivateNotice from '../PrivateNotice';
import Picture from '../Picture';
import ThemeScope from '../theme/ThemeScope';

/**
 * The tutor's screen for a live quiz: join link, who's here, and answers arriving live.
 * The sync server keeps the quiz's state, so refreshing this page carries on where it was.
 */
export default function HostLive({ quizId }) {
  const live = useLiveQuiz(quizId, 'host', null);
  const [copied, setCopied] = useState(false);
  // The site address is only known in the browser; empty while rendering on the server.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  );

  if (live.denied) return <PrivateNotice what="quiz" reason="owner" quizId={quizId} />;

  const state = live.state || { status: 'lobby', index: -1, total: 0, students: [] };
  const students = state.students || [];
  const q = state.status === 'question' ? state.question : null;
  const isLast = state.index === state.total - 1;
  const joinUrl = origin ? `${origin}/q/${quizId}/live` : '';
  const ready = live.connected && live.state;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
    } catch {
      window.prompt('Copy this link for your students', joinUrl);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ThemeScope theme={live.theme} className="min-h-[calc(100dvh-4rem)]" data-testid="theme-scope">
      <main className="mx-auto w-full max-w-4xl px-6 pb-20">
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-indigo-600">Live quiz</p>
            <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
              {state.title || 'Untitled quiz'}
            </h1>
          </div>
          <button
            type="button"
            onClick={copy}
            className="flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            <Copy size={16} /> {copied ? 'Copied' : 'Copy join link'}
          </button>
        </div>
        <p className="mt-1 break-all font-mono text-xs text-stone-500" data-testid="join-url">
          {joinUrl}
        </p>

        {live.error && (
          <p
            className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800"
            role="alert"
          >
            {live.error}
          </p>
        )}

        <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_18rem]">
          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            {state.status === 'lobby' && (
              <div className="text-center">
                <p className="text-lg text-stone-700">
                  Students join with the link above. Start when everyone is in.
                </p>
                <button
                  type="button"
                  onClick={() => live.send({ type: 'start' })}
                  disabled={!ready || !state.total}
                  data-testid="host-start"
                  className="mt-5 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                >
                  Start quiz ({state.total} questions)
                </button>
                <p className="mt-3 text-sm text-stone-500" data-testid="host-connection">
                  {!ready
                    ? 'Connecting to the live quiz server…'
                    : !state.total && (
                        <>
                          This quiz has no finished questions yet.{' '}
                          <Link href={`/q/${quizId}`} className="text-indigo-600 hover:underline">
                            Edit it
                          </Link>
                        </>
                      )}
                </p>
              </div>
            )}

            {q && (
              <>
                <p className="text-sm text-stone-500" data-testid="host-progress">
                  Question {state.index + 1} of {state.total}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-2xl font-semibold text-stone-900">
                  {q.prompt}
                </p>
                <Picture
                  image={q.image}
                  className="mt-3 max-h-72 max-w-full rounded-xl border border-stone-200"
                />
                <p className="mt-2 text-sm text-stone-500">
                  Answer: <strong className="text-stone-700">{q.rightAnswer}</strong>
                </p>
                <p className="mt-6 text-sm text-stone-600" data-testid="answered-count">
                  {students.filter((s) => s.answers[q.id]).length} of {students.length} answered
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  {isLast ? (
                    <button
                      type="button"
                      onClick={() => live.send({ type: 'finish' })}
                      disabled={!live.connected}
                      data-testid="host-finish"
                      className="rounded-xl bg-stone-900 px-5 py-2.5 font-semibold text-white hover:bg-stone-700 disabled:opacity-40"
                    >
                      Finish and show scores
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => live.send({ type: 'next' })}
                      disabled={!live.connected}
                      data-testid="host-next"
                      className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                    >
                      Next question
                    </button>
                  )}
                </div>
              </>
            )}

            {state.status === 'ended' && (
              <div className="text-center" data-testid="host-ended">
                <p className="text-2xl font-semibold text-stone-900">Quiz finished</p>
                <p className="mt-1 text-stone-600">Students now see their scores.</p>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm('Start this quiz again? The scores above will be cleared.')
                    ) {
                      live.send({ type: 'reset' });
                    }
                  }}
                  className="mx-auto mt-5 flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  <RotateCcw size={16} /> Run it again
                </button>
              </div>
            )}
          </div>

          <aside className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
              <Users size={16} /> Students ({students.length})
            </p>
            <ul className="grid gap-2" data-testid="student-list">
              {students.map((s) => {
                const a = q ? s.answers[q.id] : null;
                return (
                  <li key={s.id} className="flex items-center gap-2" data-testid="student-row">
                    <span
                      className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold text-white ${
                        s.online ? '' : 'opacity-40'
                      }`}
                      style={{ background: s.color }}
                    >
                      {(s.name || '?').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="flex-1 truncate text-sm text-stone-800">
                      {s.name}
                      {!s.online && <span className="ml-1 text-xs text-stone-400">(away)</span>}
                    </span>
                    {q &&
                      (a ? (
                        a.correct ? (
                          <CheckCircle2 size={18} className="text-emerald-600" aria-label="Right" />
                        ) : (
                          <XCircle size={18} className="text-red-500" aria-label="Wrong" />
                        )
                      ) : (
                        <span className="text-xs text-stone-400">thinking…</span>
                      ))}
                    {!q && (
                      <span className="font-mono text-xs text-stone-500">
                        {s.score}/{state.total}
                      </span>
                    )}
                  </li>
                );
              })}
              {!students.length && <li className="text-sm text-stone-400">Nobody yet</li>}
            </ul>
          </aside>
        </section>
      </main>
    </ThemeScope>
  );
}
