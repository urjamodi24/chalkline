'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { isPair, memoryTiles } from '@chalkline/shared';
import { Done, Face } from './parts';

const PAIRS = 6;
const SHOW_MISS_MS = 900; // how long two tiles that do not match stay face up

/**
 * Memory Flip: every card is two face-down tiles, its front and its back. Turn two over; if
 * they are the same card they stay open. Arrow keys move between tiles; Enter or Space turns one.
 */
/** Whole seconds since a Date.now() time. */
function secondsSince(t) {
  return Math.round((Date.now() - t) / 1000);
}

export default function MemoryGame({ cards, round, onAgain }) {
  const tiles = useMemo(() => memoryTiles(cards, PAIRS), [cards, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const [open, setOpen] = useState([]); // keys of up to two tiles turned over and not matched
  const [matched, setMatched] = useState(new Set()); // card ids
  const [moves, setMoves] = useState(0);
  const [started] = useState(() => Date.now());
  const [seconds, setSeconds] = useState(null);
  const gridRef = useRef(null);
  const pairs = tiles.length / 2;

  // Two tiles that are not a pair stay up for a moment, then turn back over.
  useEffect(() => {
    if (open.length !== 2) return;
    const t = setTimeout(() => setOpen([]), SHOW_MISS_MS);
    return () => clearTimeout(t);
  }, [open]);

  if (pairs && matched.size === pairs) {
    return (
      <Done
        text={`All ${pairs} pairs in ${moves} moves${seconds !== null ? ` and ${seconds} seconds` : ''}`}
        onAgain={onAgain}
      />
    );
  }

  const turn = (tile) => {
    if (open.length >= 2 || open.includes(tile.key) || matched.has(tile.cardId)) return;
    if (open.length === 0) {
      setOpen([tile.key]);
      return;
    }
    setMoves((m) => m + 1);
    const first = tiles.find((t) => t.key === open[0]);
    if (!isPair(first, tile)) {
      setOpen([open[0], tile.key]);
      return;
    }
    const next = new Set([...matched, tile.cardId]);
    setMatched(next);
    setOpen([]);
    if (next.size === pairs) setSeconds(secondsSince(started));
  };

  /** Arrow keys move focus around the grid, however many columns it has. */
  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const isVertical = e.key === 'ArrowUp' || e.key === 'ArrowDown';
    if (!step && !isVertical) return;
    const buttons = [...gridRef.current.querySelectorAll('button')];
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    const cols = getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').length;
    const next = isVertical ? i + (e.key === 'ArrowUp' ? -cols : cols) : i + step;
    if (next >= 0 && next < buttons.length) {
      e.preventDefault();
      buttons[next].focus();
    }
  };

  return (
    <div>
      <p className="mb-4 text-center text-sm text-stone-500" data-testid="memory-status">
        {matched.size} of {pairs} pairs · {moves} {moves === 1 ? 'move' : 'moves'}
      </p>
      <div
        ref={gridRef}
        onKeyDown={onKeyDown}
        className="grid grid-cols-3 gap-3 sm:grid-cols-4"
        data-testid="memory-grid"
      >
        {tiles.map((tile, i) => {
          const card = byId.get(tile.cardId);
          const done = matched.has(tile.cardId);
          const up = done || open.includes(tile.key);
          const front = tile.side === 'front';
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => turn(tile)}
              aria-label={up ? undefined : `Tile ${i + 1}, face down`}
              aria-pressed={up}
              disabled={done}
              data-testid="memory-tile"
              data-card={tile.cardId}
              data-up={up}
              className={`grid min-h-28 place-items-center rounded-2xl border p-3 text-center font-medium transition motion-reduce:transition-none ${
                done
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : up
                    ? `border-indigo-500 bg-white ring-1 ring-indigo-500 cl-face-${tile.side}`
                    : 'border-indigo-300 bg-indigo-600 text-white hover:bg-indigo-500'
              }`}
            >
              {up ? (
                <Face
                  text={front ? card.front : card.back}
                  image={front ? card.frontImage : card.backImage}
                />
              ) : (
                <span aria-hidden="true" className="text-2xl opacity-70">
                  ?
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
