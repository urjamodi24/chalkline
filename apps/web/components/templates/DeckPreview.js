'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Gamepad2, Layers } from 'lucide-react';
import { GamesPanel } from '../games/DeckGames';
import { Face } from '../games/parts';

function FlipCards({ cards }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];
  const go = (d) => {
    setIndex((i) => (i + d + cards.length) % cards.length);
    setFlipped(false);
  };
  const arrow =
    'grid h-11 w-11 place-items-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50';

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? 'Show the front' : 'Show the back'}
        data-testid="preview-card"
        className={`grid min-h-56 w-full place-items-center rounded-3xl border border-stone-200 bg-white p-8 text-center shadow-sm transition hover:border-indigo-300 ${flipped ? 'cl-face-back' : 'cl-face-front'}`}
      >
        <span>
          <span className="block text-xs font-semibold uppercase tracking-wide text-stone-400">
            {flipped ? 'Back' : 'Front'}
          </span>
          <span className="mt-3 block text-2xl font-semibold text-stone-900">
            {flipped ? (
              <Face text={card.back} image={card.backImage} imageClass="max-h-40 mx-auto" />
            ) : (
              <Face text={card.front} image={card.frontImage} imageClass="max-h-40 mx-auto" />
            )}
          </span>
          <span className="mt-4 block text-sm text-stone-400">Click to flip</span>
        </span>
      </button>
      <div className="mt-4 flex items-center justify-center gap-4">
        <button type="button" onClick={() => go(-1)} aria-label="Previous card" className={arrow}>
          <ChevronLeft size={18} />
        </button>
        <span className="text-sm text-stone-500" data-testid="preview-card-count">
          {index + 1} of {cards.length}
        </span>
        <button type="button" onClick={() => go(1)} aria-label="Next card" className={arrow}>
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

/** Flip through a template deck's cards, or play its games, without making a copy. */
export default function DeckPreview({ template }) {
  const [tab, setTab] = useState('cards');
  const { cards } = template.content;
  const tabClass = (on) =>
    `flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium ${
      on
        ? 'bg-stone-900 text-white'
        : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
    }`;

  return (
    <div data-testid="deck-preview">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('cards')}
          aria-pressed={tab === 'cards'}
          className={tabClass(tab === 'cards')}
        >
          <Layers size={16} /> Flip the cards
        </button>
        <button
          type="button"
          onClick={() => setTab('games')}
          aria-pressed={tab === 'games'}
          data-testid="preview-games"
          className={tabClass(tab === 'games')}
        >
          <Gamepad2 size={16} /> Play a game
        </button>
      </div>
      {tab === 'cards' ? <FlipCards cards={cards} /> : <GamesPanel cards={cards} />}
    </div>
  );
}
