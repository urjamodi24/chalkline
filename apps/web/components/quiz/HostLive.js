'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { CheckCircle2, Copy, Users, XCircle } from 'lucide-react';
import { useQuiz } from '@/lib/useQuiz';
import { useLiveHost } from '@/lib/useLiveQuiz';
import { authEnabled } from '@/lib/supabase';
import PrivateNotice from '../PrivateNotice';
import { rightAnswer } from './QuestionInput';

/** The tutor's screen for a live quiz: join link, who's here, and answers arriving live. */
export default function HostLive({ quizId }) {
  const quiz = useQuiz(quizId);
  const settings = useMemo(
    () => ({ ignoreCase: quiz.settings.ignoreCase, ignoreAccents: quiz.settings.ignoreAccents }),
    [quiz.settings.ignoreCase, quiz.settings.ignoreAccents],
  );
  const live = useLiveHost(quizId, quiz.questions, settings);
  const [copied, setCopied] = useState(false);
  // The site address is only known in the browser; empty while rendering on the server.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  );

  if (!authEnabled) {
    return (
      <p className="mt-20 text-center text-stone-500">
        Live quizzes need Supabase Realtime, which is not set up on this copy of Chalkline.
      </p>
    );
  }
  if (quiz.denied) return <PrivateNotice what="quiz" />;

  const { state, students, answers } = live;
  const q = state.status === 'question' ? quiz.questions[state.index] : null;
  const isLast = state.index === quiz.questions.length - 1;
  const joinUrl = origin ? `${origin}/q/${quizId}/live` : '';

  const scoreOf = (studentId) =>
    Math.round(Object.values(answers[studentId] || {}).reduce((sum, a) => sum + a.score, 0) * 100) /
    100;

  const finish = () => {
    const scores = Object.fromEntries(students.map((s) => [s.id, scoreOf(s.id)]));
    live.finish({ scores, total: quiz.questions.length });
  };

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
    <main className="mx-auto w-full max-w-4xl px-6 pb-20">
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-indigo-600">Live quiz</p>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
            {quiz.title || 'Untitled quiz'}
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

      <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_18rem]">
        <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          {state.status === 'lobby' && (
            <div className="text-center">
              <p className="text-lg text-stone-700">
                Students join with the link above. Start when everyone is in.
              </p>
              <button
                type="button"
                onClick={live.start}
                disabled={!live.connected || !quiz.questions.length}
                data-testid="host-start"
                className="mt-5 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                Start quiz ({quiz.questions.length} questions)
              </button>
            </div>
          )}

          {q && (
            <>
              <p className="text-sm text-stone-500" data-testid="host-progress">
                Question {state.index + 1} of {quiz.questions.length}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-2xl font-semibold text-stone-900">
                {q.prompt}
              </p>
              <p className="mt-2 text-sm text-stone-500">
                Answer: <strong className="text-stone-700">{rightAnswer(q)}</strong>
              </p>
              <p className="mt-6 text-sm text-stone-600" data-testid="answered-count">
                {students.filter((s) => answers[s.id]?.[q.id]).length} of {students.length} answered
              </p>
              <div className="mt-5 flex justify-end gap-2">
                {isLast ? (
                  <button
                    type="button"
                    onClick={finish}
                    data-testid="host-finish"
                    className="rounded-xl bg-stone-900 px-5 py-2.5 font-semibold text-white hover:bg-stone-700"
                  >
                    Finish and show scores
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={live.next}
                    data-testid="host-next"
                    className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500"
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
            </div>
          )}
        </div>

        <aside className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-stone-900">
            <Users size={16} /> Students ({students.length})
          </p>
          <ul className="grid gap-2" data-testid="student-list">
            {students.map((s) => {
              const a = q ? answers[s.id]?.[q.id] : null;
              return (
                <li key={s.id} className="flex items-center gap-2" data-testid="student-row">
                  <span
                    className="grid h-7 w-7 place-items-center rounded-full text-xs font-semibold text-white"
                    style={{ background: s.color }}
                  >
                    {(s.name || '?').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="flex-1 truncate text-sm text-stone-800">{s.name}</span>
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
                      {scoreOf(s.id)}/{quiz.questions.length}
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
  );
}
