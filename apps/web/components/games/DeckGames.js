'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Grid3x3,
  Puzzle,
  Shapes,
  Shuffle,
  SpellCheck,
  TextCursorInput,
  Timer,
} from 'lucide-react';
import {
  categoriesOf,
  categoryOf,
  distractors,
  isGuessable,
  normalize,
  scramble,
  shuffle,
} from '@chalkline/shared';
import { useDeck } from '@/lib/useDeck';
import PageLoader from '../Loader';
import PrivateNotice from '../PrivateNotice';
import { Done, Face, hasBack, hasFront } from './parts';
import HangmanGame from './HangmanGame';
import MemoryGame from './MemoryGame';
import SortingGame from './SortingGame';
import ThemeScope from '../theme/ThemeScope';

const bothSides = (c) => hasFront(c) && hasBack(c);
// Games that type or pick the back need it as text.
const textBack = (c) => hasFront(c) && Boolean(c.back.trim());
const BOTH_SIDES = 'because one side is empty.';
const TEXT_BACK =
  'because the back needs text to type or pick (picture-only backs work in Match the pairs and Memory Flip).';

/**
 * Every game: which cards it can use (`uses`), how many it needs (`min`), what to say when
 * there are not enough (`needs`), and why other cards were left out (`skips`).
 */
const GAMES = [
  {
    id: 'match',
    label: 'Match the pairs',
    Icon: Puzzle,
    min: 2,
    uses: bothSides,
    skips: BOTH_SIDES,
  },
  { id: 'memory', label: 'Memory Flip', Icon: Grid3x3, min: 3, uses: bothSides, skips: BOTH_SIDES },
  {
    id: 'hangman',
    label: 'Hangman',
    Icon: SpellCheck,
    min: 1,
    uses: (c) => isGuessable(c.front) && hasBack(c),
    needs: 'Hangman needs a card whose front is one or two words to guess.',
    skips: 'because the front is not one or two words, or the back (the clue) is empty.',
  },
  {
    id: 'sorting',
    label: 'Sorting',
    Icon: Shapes,
    min: 4,
    uses: (c) => hasFront(c) && Boolean(categoryOf(c)),
    enough: (usable) => usable.length >= 4 && categoriesOf(usable).length >= 2,
    needs:
      'Sorting needs at least 4 cards in 2 or more categories. Give cards a category in the deck editor, e.g. Mammals and Reptiles.',
    skips: 'because they have no category.',
  },
  {
    id: 'gap',
    label: 'Fill the gap',
    Icon: TextCursorInput,
    min: 1,
    uses: textBack,
    skips: TEXT_BACK,
  },
  {
    id: 'scramble',
    label: 'Spelling scramble',
    Icon: Shuffle,
    min: 1,
    uses: textBack,
    skips: TEXT_BACK,
  },
  {
    id: 'speed',
    label: '60-second speed round',
    Icon: Timer,
    min: 4,
    uses: textBack,
    // It needs four different answers to choose from, not just four cards.
    enough: (usable) => new Set(usable.map((c) => normalize(c.back))).size >= 4,
    needs:
      'The speed round needs at least 4 cards with different answers. Add more to the deck first.',
    skips: TEXT_BACK,
  },
];

const SAME = { ignoreCase: true, ignoreAccents: true };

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
  // Idle tiles take the theme's card front or back colour (cl-face-*), if there is a theme.
  // A matched pair turns green, then fades out (cl-match-done in globals.css); the tiles keep
  // their place so nothing jumps. Growing and fading are skipped for reduced motion.
  const tile = (active, done, bad, side) =>
    `cl-match-tile w-full rounded-xl border px-4 py-3 text-left text-[18px] font-medium transition duration-150 ${
      done
        ? 'cl-match-done border-emerald-300 bg-emerald-50 text-emerald-700'
        : bad
          ? 'border-red-300 bg-red-50'
          : active
            ? 'relative z-10 border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500 motion-safe:scale-105'
            : `border-stone-200 bg-white hover:border-indigo-300 cl-face-${side}`
    }`;
  return (
    <div className="cl-match-board grid grid-cols-2 gap-3 rounded-2xl p-3 sm:p-4">
      <div className="grid gap-2">
        {left.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={matched.has(c.id)}
            onClick={() => setPicked(c.id)}
            data-testid={`match-left-${c.id}`}
            className={tile(picked === c.id, matched.has(c.id), false, 'front')}
          >
            <Face text={c.front} image={c.frontImage} />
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
            className={tile(false, matched.has(c.id), wrong === c.id, 'back')}
          >
            <Face text={c.back} image={c.backImage} />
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
        <Face text={card.front} image={card.frontImage} imageClass="max-h-48 mx-auto" />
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
        <Face text={card.front} image={card.frontImage} imageClass="max-h-48 mx-auto" />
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

/**
 * The game tabs and the game being played, for any list of cards. Used by a deck's games page
 * and by the template preview.
 * @param {object} p
 * @param {{ id: string, front: string, back: string }[]} p.cards
 * @param {boolean} [p.ready]  false while the cards are still loading
 */
export function GamesPanel({ cards, ready = true }) {
  const [game, setGame] = useState('match');
  const [round, setRound] = useState(0);
  const current = GAMES.find((g) => g.id === game);
  const usable = useMemo(() => cards.filter(current.uses), [cards, current]);
  const skipped = cards.filter((c) => (hasFront(c) || hasBack(c)) && !usable.includes(c)).length;
  const enough = current.enough ? current.enough(usable) : usable.length >= current.min;
  const again = () => setRound((r) => r + 1);
  const props = { cards: usable, round, onAgain: again };

  return (
    <>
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
                ? 'bg-primary text-white'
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
          <PageLoader label="Loading the deck…" className="py-10" />
        ) : !enough ? (
          <p className="text-center text-stone-500" data-testid="game-needs-more">
            {current.needs ||
              `This game needs at least ${current.min} cards. Add more to the deck first.`}
          </p>
        ) : game === 'match' ? (
          <MatchGame key={round} {...props} />
        ) : game === 'memory' ? (
          <MemoryGame key={round} {...props} />
        ) : game === 'hangman' ? (
          <HangmanGame key={round} {...props} />
        ) : game === 'sorting' ? (
          <SortingGame key={round} {...props} />
        ) : game === 'gap' ? (
          <TypeGame key={round} {...props} />
        ) : game === 'scramble' ? (
          <TypeGame key={round} {...props} scrambled />
        ) : (
          <SpeedRound key={round} {...props} />
        )}
      </section>
      {ready && skipped > 0 && (
        <p className="mt-3 text-center text-sm text-stone-500" data-testid="game-skipped">
          {skipped === 1 ? '1 card is' : `${skipped} cards are`} left out of this game,{' '}
          {current.skips}
        </p>
      )}
    </>
  );
}

/** The games made from any deck's cards. */
export default function DeckGames({ deckId }) {
  const { denied, invalid, ready, title, cards, theme } = useDeck(deckId);

  if (invalid) return <PrivateNotice what="deck" reason="invalid" />;
  if (denied) return <PrivateNotice what="deck" />;

  return (
    <ThemeScope theme={theme} className="min-h-[calc(100dvh-4rem)]" data-testid="theme-scope">
      <main className="mx-auto w-full max-w-3xl px-6 pb-20">
        <Link
          href={`/d/${deckId}`}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
        >
          <ArrowLeft size={16} /> {title || 'Deck'}
        </Link>
        <GamesPanel cards={cards} ready={ready} />
      </main>
    </ThemeScope>
  );
}
