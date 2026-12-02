'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Puzzle, Shuffle, TextCursorInput, Timer } from 'lucide-react';
import { distractors, normalize, scramble, shuffle } from '@chalkline/shared';
import { useDeck } from '@/lib/useDeck';
import PrivateNotice from '../PrivateNotice';

const GAMES = [
  { id: 'match', label: 'Match the pairs', Icon: Puzzle, min: 2 },
  { id: 'gap', label: 'Fill the gap', Icon: TextCursorInput, min: 1 },
  { id: 'scramble', label: 'Spelling scramble', Icon: Shuffle, min: 1 },
  { id: 'speed', label: '60-second speed round', Icon: Timer, min: 4 },
];

const SAME = { ignoreCase: true, ignoreAccents: true };

function Done({ text, onAgain }) {
  return (
    <div className="py-10 text-center" data-testid="game-done">
      <p className="text-2xl font-semibold text-stone-900">{text}</p>
      <button
        type="button"
        onClick={onAgain}
        className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500"
      >
        Play again
      </button>
    </div>
  );
}

/** Click a word, then its meaning. Up to 6 pairs per round. */
function MatchGame({ cards, round, onAgain }) {
  const pairs = useMemo(() => shuffle(cards).slice(0, 6), [cards, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = useMemo(() => shuffle(pairs), [pairs]);
  const right = useMemo(() => shuffle(pairs), [pairs]);
  const [picked, setPicked] = useState(null);
  const [matched, setMatched] = useState(new Set());
  const [wrong, setWrong] = useState(null);
  const [tries, setTries] = useState(0);

  const pickRight = (card) => {
    if (!picked || matched.has(card.id)) return;
    setTries((t) => t + 1);
    if (picked === card.id) {
      setMatched(new Set([...matched, card.id]));
      setPicked(null);
    } else {
      setWrong(card.id);
      setTimeout(() => setWrong(null), 500);
    }
  };

  if (matched.size === pairs.length) {
    return <Done text={`All ${pairs.length} pairs in ${tries} tries`} onAgain={onAgain} />;
  }
  const tile = (active, done, bad) =>
    `w-full rounded-xl border px-4 py-3 text-left font-medium transition ${
      done
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60'
        : bad
          ? 'border-red-300 bg-red-50'
          : active
            ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500'
            : 'border-stone-200 bg-white hover:border-indigo-300'
    }`;
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="grid gap-2">
        {left.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={matched.has(c.id)}
            onClick={() => setPicked(c.id)}
            data-testid={`match-left-${c.id}`}
            className={tile(picked === c.id, matched.has(c.id), false)}
          >
            {c.front}
          </button>
        ))}
      </div>
      <div className="grid gap-2">
        {right.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={matched.has(c.id)}
            onClick={() => pickRight(c)}
            data-testid={`match-right-${c.id}`}
            className={tile(false, matched.has(c.id), wrong === c.id)}
          >
            {c.back}
          </button>
        ))}
      </div>
    </div>
  );
}

/** See the front, type the back. Accents and capitals don't matter. */
function TypeGame({ cards, round, onAgain, scrambled }) {
  const order = useMemo(() => shuffle(cards).slice(0, 10), [cards, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const hints = useMemo(
    () => Object.fromEntries(order.map((c) => [c.id, scramble(c.back)])),
    [order],
  );
  const [i, setI] = useState(0);
  const [value, setValue] = useState('');
  const [feedback, setFeedback] = useState(null); // 'right' | 'wrong'
  const [score, setScore] = useState(0);
  const card = order[i];

  if (!card) return <Done text={`${score} of ${order.length} right`} onAgain={onAgain} />;

  const check = (e) => {
    e.preventDefault();
    if (feedback) {
      setFeedback(null);
      setValue('');
      setI(i + 1);
      return;
    }
    const right = normalize(value, SAME) === normalize(card.back, SAME);
    if (right) setScore(score + 1);
    setFeedback(right ? 'right' : 'wrong');
  };

  return (
    <form onSubmit={check} className="mx-auto max-w-md text-center">
      <p className="text-sm text-stone-500">
        {i + 1} of {order.length} · score {score}
      </p>
      <p className="mt-3 text-3xl font-semibold text-stone-900" data-testid="game-front">
        {card.front}
      </p>
      {scrambled && (
        <p
          className="mt-3 font-mono text-2xl tracking-[0.3em] text-indigo-700"
          data-testid="scrambled"
        >
          {hints[card.id]}
        </p>
      )}
      <input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={!!feedback}
        placeholder={scrambled ? 'Unscramble it' : 'Type the answer'}
        aria-label="Your answer"
        data-testid="game-input"
        className="mt-5 w-full rounded-xl border border-stone-300 px-4 py-3 text-center text-lg outline-none focus:border-indigo-500"
      />
      {feedback && (
        <p
          className={`mt-3 font-medium ${feedback === 'right' ? 'text-emerald-700' : 'text-red-600'}`}
          data-testid="game-feedback"
        >
          {feedback === 'right' ? 'Right!' : `It was “${card.back}”`}
        </p>
      )}
      <button
        type="submit"
        data-testid="game-check"
        className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500"
      >
        {feedback ? 'Next' : 'Check'}
      </button>
    </form>
  );
}

/** As many right answers as possible in 60 seconds, choosing from four. */
function SpeedRound({ cards, onAgain, seconds = 60 }) {
  const [left, setLeft] = useState(seconds);
  const [score, setScore] = useState(0);
  const [asked, setAsked] = useState(0);
  const [card, setCard] = useState(() => shuffle(cards)[0]);

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const options = useMemo(
    () => shuffle([card.back, ...distractors(cards, card.id, 3)]),
    [card, cards],
  );

  const choose = useCallback(
    (option) => {
      if (normalize(option) === normalize(card.back)) setScore((s) => s + 1);
      setAsked((n) => n + 1);
      const others = cards.filter((c) => c.id !== card.id);
      setCard(shuffle(others)[0] || card);
    },
    [card, cards],
  );

  if (left <= 0) {
    return <Done text={`${score} right out of ${asked} in ${seconds} seconds`} onAgain={onAgain} />;
  }
  return (
    <div className="mx-auto max-w-md text-center">
      <div className="flex items-center justify-between text-sm text-stone-500">
        <span data-testid="speed-score">Score {score}</span>
        <span
          className={`font-mono tabular-nums ${left <= 10 ? 'text-red-600' : ''}`}
          data-testid="speed-timer"
        >
          0:{String(left).padStart(2, '0')}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200">
        <div
          className="h-full bg-indigo-500 transition-all"
          style={{ width: `${(left / seconds) * 100}%` }}
        />
      </div>
      <p className="mt-6 text-3xl font-semibold text-stone-900" data-testid="game-front">
        {card.front}
      </p>
      <div className="mt-6 grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => choose(o)}
            data-testid="speed-option"
            className="rounded-xl border border-stone-200 bg-white px-4 py-3 font-medium hover:border-indigo-400 hover:bg-indigo-50"
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Four games made from any deck's cards. */
export default function DeckGames({ deckId }) {
  const { denied, ready, title, cards } = useDeck(deckId);
  const [game, setGame] = useState('match');
  const [round, setRound] = useState(0);
  const usable = useMemo(() => cards.filter((c) => c.front.trim() && c.back.trim()), [cards]);

  if (denied) return <PrivateNotice what="deck" />;
  const current = GAMES.find((g) => g.id === game);
  const again = () => setRound((r) => r + 1);
  const props = { cards: usable, round, onAgain: again };

  return (
    <main className="mx-auto w-full max-w-3xl px-6 pb-20">
      <Link
        href={`/d/${deckId}`}
        className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
      >
        <ArrowLeft size={16} /> {title || 'Deck'}
      </Link>
      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Games">
        {GAMES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={game === id}
            onClick={() => {
              setGame(id);
              again();
            }}
            data-testid={`game-${id}`}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium ${
              game === id
                ? 'bg-indigo-600 text-white'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      <section
        className="mt-6 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
        data-testid="game-area"
      >
        {!ready ? (
          <p className="text-center text-stone-500">Loading the deck…</p>
        ) : usable.length < current.min ? (
          <p className="text-center text-stone-500">
            This game needs at least {current.min} cards. Add more to the deck first.
          </p>
        ) : game === 'match' ? (
          <MatchGame key={round} {...props} />
        ) : game === 'gap' ? (
          <TypeGame key={round} {...props} />
        ) : game === 'scramble' ? (
          <TypeGame key={round} {...props} scrambled />
        ) : (
          <SpeedRound key={round} {...props} />
        )}
      </section>
    </main>
  );
}
