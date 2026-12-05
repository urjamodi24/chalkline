'use client';

import { useMemo, useState } from 'react';
import { categoriesOf, categoryOf, checkSorting, sortingRound } from '@chalkline/shared';
import { Done, Face } from './parts';

const PER_ROUND = 8;

/**
 * Sorting: put each card into its category, then check. Drag a card onto a bucket, or pick a
 * card (click, or Enter) and then a bucket. A placed card can be picked up again.
 */
export default function SortingGame({ cards, round, onAgain }) {
  const roundCards = useMemo(() => sortingRound(cards, PER_ROUND), [cards, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const buckets = useMemo(() => categoriesOf(roundCards), [roundCards]);
  const [placed, setPlaced] = useState({}); // card id -> bucket name
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [over, setOver] = useState(null); // bucket being dragged over

  const place = (cardId, bucket) => {
    if (!cardId || result) return;
    setPlaced((p) => ({ ...p, [cardId]: bucket }));
    setSelected(null);
  };
  const unplaced = roundCards.filter((c) => !placed[c.id]);

  if (result && result.right === result.total) {
    return <Done text={`All ${result.total} sorted right!`} onAgain={onAgain} />;
  }

  const cardButton = (c) => {
    const wrong = result?.wrong.includes(c.id);
    return (
      <button
        key={c.id}
        type="button"
        draggable={!result}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', c.id);
          e.dataTransfer.effectAllowed = 'move';
          setSelected(c.id);
        }}
        onClick={() => !result && setSelected(selected === c.id ? null : c.id)}
        aria-pressed={selected === c.id}
        data-testid={`sort-card-${c.id}`}
        className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
          wrong
            ? 'border-red-300 bg-red-50'
            : selected === c.id
              ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500'
              : 'cl-face-front border-stone-200 bg-white hover:border-indigo-300'
        } ${result ? 'cursor-default' : 'cursor-grab'}`}
      >
        <Face text={c.front} image={c.frontImage} imageClass="max-h-14" />
        {wrong && <span className="mt-1 block text-xs text-red-600">Goes in {categoryOf(c)}</span>}
      </button>
    );
  };

  return (
    <div>
      <p className="text-center text-sm text-stone-500">
        {selected
          ? 'Now choose the category it belongs in.'
          : 'Drag each card into its category, or click a card and then a category.'}
      </p>

      <div
        className="mt-4 flex min-h-16 flex-wrap justify-center gap-2 rounded-2xl border border-dashed border-stone-300 p-3"
        aria-label="Cards to sort"
        data-testid="sort-tray"
      >
        {unplaced.length ? (
          unplaced.map(cardButton)
        ) : (
          <span className="self-center text-sm text-stone-400">All cards placed</span>
        )}
      </div>

      <div
        className={`mt-4 grid gap-3 ${buckets.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
      >
        {buckets.map((bucket) => {
          const inside = roundCards.filter((c) => placed[c.id] === bucket);
          return (
            <div
              key={bucket}
              onDragOver={(e) => {
                if (result) return;
                e.preventDefault();
                setOver(bucket);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                place(e.dataTransfer.getData('text/plain'), bucket);
              }}
              className={`flex min-h-40 flex-col rounded-2xl border p-3 transition ${
                over === bucket ? 'border-indigo-500 bg-indigo-50' : 'border-stone-200 bg-stone-50'
              }`}
              data-testid={`bucket-${bucket}`}
            >
              <button
                type="button"
                onClick={() => place(selected, bucket)}
                disabled={!selected || !!result}
                aria-label={`Put the chosen card in ${bucket}`}
                data-testid={`bucket-button-${bucket}`}
                className="rounded-lg px-2 py-1.5 text-left font-semibold text-stone-900 enabled:hover:bg-indigo-50 enabled:hover:text-indigo-700"
              >
                {bucket}
                <span className="ml-1.5 text-xs font-normal text-stone-500">({inside.length})</span>
              </button>
              <div className="mt-2 flex flex-wrap gap-2">{inside.map(cardButton)}</div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {result ? (
          <>
            <p className="font-medium text-stone-900" data-testid="sort-result">
              {result.right} of {result.total} right. The red cards are in the wrong place.
            </p>
            <button
              type="button"
              onClick={() => {
                const keep = {};
                for (const [id, b] of Object.entries(placed)) {
                  if (!result.wrong.includes(id)) keep[id] = b;
                }
                setPlaced(keep);
                setResult(null);
              }}
              data-testid="sort-retry"
              className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Fix the red ones
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setResult(checkSorting(roundCards, placed))}
            disabled={unplaced.length > 0}
            data-testid="sort-check"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            Check
          </button>
        )}
      </div>
    </div>
  );
}
