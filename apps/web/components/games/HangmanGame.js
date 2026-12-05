'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MAX_WRONG, foldLetter, hangmanState, shuffle } from '@chalkline/shared';
import { Done, Face } from './parts';

const WORDS = 8; // per round
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

/**
 * Hangman: guess the card's front letter by letter, with its back as the clue. Six wrong
 * letters end the word. Type on the keyboard or press the letters on screen; accents count
 * as the plain letter.
 */
export default function HangmanGame({ cards, round, onAgain }) {
  const words = useMemo(() => shuffle(cards).slice(0, WORDS), [cards, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [guesses, setGuesses] = useState([]);
  const [score, setScore] = useState(0);
  const card = words[i];
  const state = card ? hangmanState(card.front, guesses) : null;
  const over = state && (state.solved || state.lost);

  const guess = useCallback(
    (letter) => {
      const l = foldLetter(letter);
      if (!state || over || guesses.includes(l)) return;
      const next = [...guesses, l];
      setGuesses(next);
      if (hangmanState(card.front, next).solved) setScore((s) => s + 1);
    },
    [state, over, guesses, card],
  );

  const next = useCallback(() => {
    setGuesses([]);
    setI((n) => n + 1);
  }, []);

  // Letters typed anywhere on the page are guesses; Enter goes on once a word is over.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      if (over && e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (e.key.length === 1 && /\p{L}/u.test(e.key)) {
        guess(e.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [guess, next, over]);

  if (!card) return <Done text={`${score} of ${words.length} words guessed`} onAgain={onAgain} />;

  const left = MAX_WRONG - state.wrong;
  return (
    <div className="mx-auto max-w-xl text-center">
      <p className="text-sm text-stone-500">
        Word {i + 1} of {words.length} · score {score}
      </p>
      <div className="mt-3 text-stone-700" data-testid="hangman-clue">
        <span className="block text-xs font-semibold uppercase tracking-wide text-stone-400">
          Clue
        </span>
        <span className="mt-1 block text-lg">
          <Face text={card.back} image={card.backImage} imageClass="max-h-32 mx-auto" />
        </span>
      </div>

      <p
        className="mt-6 flex flex-wrap justify-center gap-1.5 font-mono text-3xl font-semibold text-stone-900"
        aria-label={`The word so far: ${state.mask.map((c) => c ?? 'blank').join(' ')}`}
        data-testid="hangman-word"
      >
        {state.mask.map((ch, n) =>
          ch === ' ' ? (
            <span key={n} className="w-4" />
          ) : (
            <span key={n} className="min-w-7 border-b-2 border-stone-300 pb-0.5">
              {ch ??
                (state.lost ? (
                  <span className="text-red-600">{[...card.front.trim()][n]}</span>
                ) : (
                  ' '
                ))}
            </span>
          ),
        )}
      </p>

      <p className="mt-4 text-sm text-stone-600" data-testid="hangman-left">
        {left} wrong {left === 1 ? 'guess' : 'guesses'} left
        {state.wrongLetters.length > 0 && (
          <> · not in it: {state.wrongLetters.join(' ').toUpperCase()}</>
        )}
      </p>
      <div className="mx-auto mt-2 flex w-fit gap-1.5" aria-hidden="true">
        {Array.from({ length: MAX_WRONG }, (_, n) => (
          <span
            key={n}
            className={`h-2.5 w-6 rounded-full ${n < state.wrong ? 'bg-red-400' : 'bg-stone-200'}`}
          />
        ))}
      </div>

      {over ? (
        <div className="mt-6">
          <p
            className={`font-medium ${state.solved ? 'text-emerald-700' : 'text-red-600'}`}
            data-testid="hangman-result"
          >
            {state.solved ? 'You got it!' : `It was “${card.front.trim()}”`}
          </p>
          <button
            type="button"
            onClick={next}
            autoFocus
            data-testid="hangman-next"
            className="mt-3 rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500"
          >
            {i + 1 < words.length ? 'Next word' : 'See your score'}
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap justify-center gap-1.5" data-testid="hangman-letters">
          {ALPHABET.map((l) => {
            const used = guesses.includes(l);
            return (
              <button
                key={l}
                type="button"
                onClick={() => guess(l)}
                disabled={used}
                aria-label={`Guess ${l.toUpperCase()}`}
                data-testid={`letter-${l}`}
                className="h-10 w-10 rounded-lg border border-stone-200 bg-white font-semibold uppercase text-stone-800 hover:border-indigo-400 disabled:opacity-30"
              >
                {l}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
