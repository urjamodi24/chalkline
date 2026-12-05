'use client';

import Picture from '../Picture';

/** True when a side of a card has something to show: text, a picture, or both. */
export const hasFront = (c) => Boolean(c.front.trim() || c.frontImage);
export const hasBack = (c) => Boolean(c.back.trim() || c.backImage);

/** One side of a card in a game: its picture (if any) above its text. */
export function Face({ text, image, imageClass = 'max-h-20' }) {
  if (!image) return text;
  return (
    <span className="grid justify-items-center gap-1.5">
      <Picture image={image} className={`${imageClass} max-w-full rounded-lg`} />
      {text && <span>{text}</span>}
    </span>
  );
}

/** The end of a round: the score and a button to play again. */
export function Done({ text, onAgain }) {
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
