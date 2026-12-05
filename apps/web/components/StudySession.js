'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, PartyPopper, RotateCcw } from 'lucide-react';
import { dueQueue, newCardState, previewLabel, review } from '@chalkline/shared';
import { useDeck } from '@/lib/useDeck';
import { useProgress } from '@/lib/progress';
import { useNow } from '@/lib/useNow';
import { useActivity } from '@/lib/activity';
import JournalForm from './JournalForm';
import PageLoader from './Loader';
import PrivateNotice from './PrivateNotice';
import Picture from './Picture';
import ThemeScope from './theme/ThemeScope';

const BUTTONS = [
  {
    grade: 'again',
    label: 'Again',
    key: '1',
    tone: 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100',
  },
  {
    grade: 'hard',
    label: 'Hard',
    key: '2',
    tone: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
  },
  {
    grade: 'good',
    label: 'Good',
    key: '3',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  },
  {
    grade: 'easy',
    label: 'Easy',
    key: '4',
    tone: 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100',
  },
];

/** How many cards later a forgotten card comes back in this session. */
const AGAIN_GAP = 3;

function formatDue(ms) {
  const days = Math.round((ms - Date.now()) / 86_400_000);
  if (days <= 0) return 'later today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

/**
 * One study session: show the front, reveal the back, grade it.
 * Grades update the card's SM-2 state; "Again" puts the card back into this session.
 */
export default function StudySession({ deckId }) {
  const { denied, invalid, ready, title, cards, theme } = useDeck(deckId);
  const [progress, setProgress] = useProgress(deckId);
  const [queue, setQueue] = useState(null); // card ids still to show this session
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const now = useNow();
  const { record } = useActivity();
  // When the student last did something, to count study time (idle gaps are capped).
  const lastActionRef = useRef(null);

  // Build the session's queue once the deck and progress have loaded.
  // (Setting state while rendering is React's pattern for deriving it from new data.)
  if (queue === null && ready && now && progress !== undefined && cards.length > 0) {
    setQueue(dueQueue(cards, progress, now));
  }

  // Cards someone deleted while you study simply drop out of the queue.
  const cardIds = useMemo(() => new Set(cards.map((c) => c.id)), [cards]);
  const remaining = useMemo(
    () => (queue ? queue.filter((id) => cardIds.has(id)) : null),
    [queue, cardIds],
  );
  const card = remaining?.length ? cards.find((c) => c.id === remaining[0]) : null;
  const state = card ? progress?.[card.id] || newCardState() : null;

  const grade = useCallback(
    (g) => {
      if (!card || !revealed) return;
      const at = Date.now();
      const next = review(state, g, at);
      const since = lastActionRef.current ? (at - lastActionRef.current) / 1000 : 10;
      lastActionRef.current = at;
      record(1, Math.min(120, since));
      setProgress({ ...progress, [card.id]: next });
      const rest = remaining.slice(1);
      if (g === 'again') rest.splice(Math.min(AGAIN_GAP, rest.length), 0, card.id);
      setQueue(rest);
      setRevealed(false);
      setReviewed((n) => n + 1);
    },
    [card, revealed, state, progress, setProgress, remaining, record],
  );

  // Space or Enter reveals; 1 to 4 grade.
  useEffect(() => {
    const onKey = (e) => {
      if (!card) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setRevealed(true);
        return;
      }
      const button = BUTTONS.find((b) => b.key === e.key);
      if (revealed && button) grade(button.grade);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, revealed, grade]);

  const total = reviewed + (remaining?.length || 0);
  if (invalid) return <PrivateNotice what="deck" reason="invalid" />;
  if (denied) return <PrivateNotice what="deck" />;
  const nextDue =
    progress && cards.length
      ? Math.min(...cards.map((c) => progress[c.id]?.due ?? Infinity))
      : Infinity;

  return (
    <ThemeScope theme={theme} className="min-h-[calc(100dvh-4rem)]" data-testid="theme-scope">
      <main className="mx-auto flex min-h-[calc(100dvh-5rem)] w-full max-w-2xl flex-col px-6 pb-10">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={`/d/${deckId}`}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
          >
            <ArrowLeft size={16} /> {title || 'Deck'}
          </Link>
          {remaining && (
            <span className="font-mono text-xs tabular-nums text-stone-500" data-testid="remaining">
              {remaining.length} left
            </span>
          )}
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-200">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all"
            style={{ width: total ? `${(reviewed / total) * 100}%` : '0%' }}
          />
        </div>

        {ready && queue === null && cards.length === 0 ? (
          <p className="mt-20 text-center text-stone-500">This deck has no cards yet.</p>
        ) : !ready || queue === null ? (
          <PageLoader label="Loading the deck…" className="min-h-[50vh]" />
        ) : !card ? (
          <div className="mt-16 text-center" data-testid="session-done">
            <PartyPopper className="mx-auto text-indigo-500" size={40} />
            <h1 className="mt-4 text-2xl font-semibold text-stone-900">
              {reviewed ? 'Session complete' : 'Nothing due right now'}
            </h1>
            <p className="mt-2 text-stone-600">
              {reviewed ? `You reviewed ${reviewed} ${reviewed === 1 ? 'card' : 'cards'}. ` : ''}
              {Number.isFinite(nextDue) ? `Next review ${formatDue(nextDue)}.` : ''}
            </p>
            <button
              type="button"
              onClick={() => {
                setQueue(null);
                setReviewed(0);
              }}
              className="mx-auto mt-6 flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              <RotateCcw size={16} /> Check again
            </button>
            {reviewed > 0 && (
              <div className="mt-8">
                <JournalForm roomId={deckId} />
              </div>
            )}
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setRevealed(true)}
              disabled={revealed}
              data-testid="flashcard"
              className="mt-8 flex min-h-72 flex-1 flex-col items-center justify-center rounded-3xl cl-face-front border border-stone-200 bg-white p-8 text-center shadow-[0_12px_40px_-12px_rgba(28,25,23,0.25)]"
            >
              <Picture image={card.frontImage} className="mb-4 max-h-56 max-w-full rounded-xl" />
              <span
                className="whitespace-pre-wrap text-3xl font-semibold text-stone-900"
                data-testid="card-front"
              >
                {card.front}
              </span>
              {revealed ? (
                <>
                  <span className="my-6 h-px w-24 bg-stone-200" />
                  {/* With a theme, the back has its own background (cl-face-back). */}
                  <span className="cl-face-back cl-face-panel flex flex-col items-center">
                    <Picture
                      image={card.backImage}
                      className="mb-4 max-h-56 max-w-full rounded-xl"
                    />
                    <span
                      className="whitespace-pre-wrap text-2xl text-stone-700"
                      data-testid="card-back"
                    >
                      {card.back}
                    </span>
                  </span>
                </>
              ) : (
                <span className="mt-8 text-sm text-stone-400">
                  Click or press Space to show the answer
                </span>
              )}
            </button>

            <div className="mt-6 grid grid-cols-4 gap-2">
              {BUTTONS.map((b) => (
                <button
                  key={b.grade}
                  type="button"
                  onClick={() => grade(b.grade)}
                  disabled={!revealed}
                  data-testid={`grade-${b.grade}`}
                  className={`rounded-2xl border px-2 py-3 font-semibold transition disabled:opacity-30 ${b.tone}`}
                >
                  <span className="block">{b.label}</span>
                  <span className="block text-xs font-normal opacity-70">
                    {previewLabel(state, b.grade)} · {b.key}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </main>
    </ThemeScope>
  );
}
