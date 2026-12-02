'use client';

import { useEffect, useRef, useState } from 'react';
import { Hourglass, Send } from 'lucide-react';
import { useQuiz } from '@/lib/useQuiz';
import { useLiveStudent } from '@/lib/useLiveQuiz';
import { useIdentity } from '@/lib/identity';
import { useAuth } from '@/lib/auth';
import { authEnabled } from '@/lib/supabase';
import { saveResult } from '@/lib/results';
import NamePrompt from '../NamePrompt';
import PrivateNotice from '../PrivateNotice';
import QuestionInput from './QuestionInput';

/** A student's screen in a live quiz: wait, answer each question as the tutor shows it, see the score. */
export default function StudentLive({ quizId }) {
  const [me, setName, identityReady] = useIdentity();
  const { status, user } = useAuth();
  const quiz = useQuiz(quizId);
  const live = useLiveStudent(quizId, me);
  const [draft, setDraft] = useState({});
  const savedRef = useRef(false);

  const { state, sent } = live;
  const q = state.status === 'question' ? quiz.questions[state.index] : null;
  const myScore = state.status === 'ended' && me ? state.scores?.scores?.[me.id] : undefined;

  // Keep the final score with the student's results.
  useEffect(() => {
    if (myScore === undefined || savedRef.current) return;
    savedRef.current = true;
    const total = state.scores.total;
    saveResult(
      {
        quizId,
        title: quiz.title || 'Live quiz',
        score: myScore,
        total,
        percent: total ? Math.round((myScore / total) * 100) : 0,
        responses: sent,
        dueAt: null,
        mode: 'live',
      },
      status === 'signedIn' ? user.id : null,
    );
  }, [myScore, state.scores, quizId, quiz.title, sent, status, user]);

  if (!authEnabled) {
    return <p className="mt-20 text-center text-stone-500">Live quizzes are not set up here.</p>;
  }
  if (!identityReady) return null;
  if (!me) return <NamePrompt onSubmit={setName} />;
  if (quiz.denied) return <PrivateNotice what="quiz" />;

  return (
    <main className="mx-auto w-full max-w-2xl px-6 pb-20">
      <p className="mt-4 text-sm font-medium text-indigo-600">Live quiz · {me.name}</p>
      <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
        {quiz.title || 'Untitled quiz'}
      </h1>

      <div
        className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
        data-testid="live-panel"
      >
        {state.status === 'lobby' && (
          <div className="py-10 text-center text-stone-600" data-testid="live-waiting">
            <Hourglass className="mx-auto mb-3 text-stone-400" />
            {live.hostHere
              ? 'You are in. Waiting for your tutor to start…'
              : 'Waiting for your tutor to open the quiz…'}
          </div>
        )}

        {q && (
          <>
            <p className="text-sm text-stone-500">
              Question {state.index + 1} of {quiz.questions.length}
            </p>
            <p
              className="mb-4 mt-2 whitespace-pre-wrap text-xl font-semibold text-stone-900"
              data-testid="live-prompt"
            >
              {q.prompt}
            </p>
            <QuestionInput
              q={q}
              value={sent[q.id] ?? draft[q.id]}
              onChange={(v) => setDraft({ ...draft, [q.id]: v })}
              disabled={sent[q.id] !== undefined}
            />
            <div className="mt-5 flex items-center justify-end gap-3">
              {sent[q.id] !== undefined ? (
                <span className="text-sm font-medium text-emerald-700" data-testid="answer-sent">
                  Answer sent. Wait for the next question.
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => live.answer(q.id, draft[q.id])}
                  disabled={draft[q.id] === undefined || draft[q.id] === ''}
                  data-testid="send-answer"
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                >
                  <Send size={16} /> Send answer
                </button>
              )}
            </div>
          </>
        )}

        {state.status === 'ended' && (
          <div className="py-8 text-center" data-testid="live-score">
            <p className="text-sm font-medium text-indigo-700">Your score</p>
            <p className="text-4xl font-semibold text-stone-900">
              {myScore ?? 0} / {state.scores?.total ?? quiz.questions.length}
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
