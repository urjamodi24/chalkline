'use client';

import { useEffect, useRef, useState } from 'react';
import { Hourglass, Send } from 'lucide-react';
import { useLiveQuiz } from '@/lib/useLiveQuiz';
import { useIdentity } from '@/lib/identity';
import { useAuth } from '@/lib/auth';
import { saveResult } from '@/lib/results';
import NamePrompt from '../NamePrompt';
import JournalForm from '../JournalForm';
import { ChalkLoader, useBusy } from '../Loader';
import QuestionInput, { isAnswered } from './QuestionInput';
import Picture from '../Picture';
import ThemeScope from '../theme/ThemeScope';

/**
 * A student's screen in a live quiz: wait, answer each question as the tutor shows it, see
 * the score. The server remembers answers, so a refresh shows what was already sent, and it
 * saves signed-in students' scores itself.
 */
export default function StudentLive({ quizId }) {
  const [me, setName, identityReady] = useIdentity();
  const { status, user } = useAuth();
  const live = useLiveQuiz(quizId, 'student', me);
  useBusy(Boolean(me) && !live.state && !live.denied);
  const [draft, setDraft] = useState({});
  const [sending, setSending] = useState(null); // question id waiting for the server
  const keptRef = useRef(false);

  const state = live.state || { status: 'lobby', index: -1, total: 0 };
  const q = state.status === 'question' ? state.question : null;
  const sent = q && state.myAnswer !== null && state.myAnswer !== undefined;

  // Keep the final score in this browser for the progress page (the server saves it to the
  // account for signed-in students).
  const final = live.state;
  useEffect(() => {
    if (final?.status !== 'ended' || final.myScore === null || keptRef.current) return;
    keptRef.current = true;
    saveResult(
      {
        quizId,
        title: final.title || 'Live quiz',
        score: final.myScore,
        total: final.total,
        percent: final.total ? Math.round((final.myScore / final.total) * 100) : 0,
        dueAt: null,
        mode: 'live',
      },
      status === 'signedIn' ? user.id : null,
    );
  }, [final, quizId, status, user]);

  if (!identityReady) return null;
  if (!me) return <NamePrompt onSubmit={setName} />;

  const send = () => {
    setSending(q.id);
    live.send({ type: 'answer', questionId: q.id, response: draft[q.id] });
  };
  const waiting = q && sending === q.id && !sent;

  return (
    <ThemeScope theme={live.theme} className="min-h-[calc(100dvh-4rem)]" data-testid="theme-scope">
      <main className="mx-auto w-full max-w-2xl px-6 pb-20">
        <p className="mt-4 text-sm font-medium text-indigo-600">Live quiz · {me.name}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
          {state.title || 'Live quiz'}
        </h1>

        {(live.error || (!live.connected && live.state)) && (
          <p
            className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800"
            role="alert"
          >
            {live.error || 'Reconnecting…'}
          </p>
        )}

        <div
          className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
          data-testid="live-panel"
        >
          {state.status === 'lobby' && (
            <div className="py-10 text-center text-stone-600" data-testid="live-waiting">
              <div className="mb-3 flex justify-center">
                {live.state ? <Hourglass className="text-stone-400" /> : <ChalkLoader size={56} />}
              </div>
              {!live.state
                ? 'Connecting…'
                : state.hostHere
                  ? 'You are in. Waiting for your tutor to start…'
                  : 'You are in. Waiting for your tutor to open the quiz…'}
            </div>
          )}

          {q && (
            <>
              <p className="text-sm text-stone-500">
                Question {state.index + 1} of {state.total}
              </p>
              <p
                className="mb-4 mt-2 whitespace-pre-wrap text-xl font-semibold text-stone-900"
                data-testid="live-prompt"
              >
                {q.prompt}
              </p>
              <Picture
                image={q.image}
                className="mb-4 max-h-72 max-w-full rounded-xl border border-stone-200"
              />
              <QuestionInput
                q={q}
                value={sent ? state.myAnswer : draft[q.id]}
                onChange={(v) => setDraft({ ...draft, [q.id]: v })}
                disabled={sent || waiting}
              />
              <div className="mt-5 flex items-center justify-end gap-3">
                {sent ? (
                  <span className="text-sm font-medium text-emerald-700" data-testid="answer-sent">
                    Answer sent. Wait for the next question.
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={send}
                    disabled={waiting || !live.connected || !isAnswered(q, draft[q.id])}
                    data-testid="send-answer"
                    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                  >
                    <Send size={16} /> {waiting ? 'Sending…' : 'Send answer'}
                  </button>
                )}
              </div>
            </>
          )}

          {state.status === 'ended' && (
            <div className="py-8 text-center" data-testid="live-score">
              {state.myScore === null ? (
                <p className="text-stone-600">This quiz finished before you joined.</p>
              ) : (
                <>
                  <p className="text-sm font-medium text-indigo-700">Your score</p>
                  <p className="text-4xl font-semibold text-stone-900">
                    {state.myScore} / {state.total}
                  </p>
                  <div className="mx-auto mt-8 max-w-lg">
                    <JournalForm roomId={quizId} about="quiz" />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </ThemeScope>
  );
}
