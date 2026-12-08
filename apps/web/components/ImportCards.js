'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, FileUp, Trash2, X } from 'lucide-react';
import { MAX_IMPORT_CARDS, parseCards } from '@chalkline/shared';
import { IMPORT_ACCEPT, ImportError, readImportFile } from '@/lib/cardImportFiles';

const FORMAT_NAMES = {
  labels: 'Q: and A: labels',
  table: 'a table',
  numbered: 'numbered questions',
  lines: 'one card per line',
  questions: 'questions and the answers under them',
};

const EXAMPLE = `Q: What is photosynthesis?
A: How plants make food from sunlight

dog - perro
Mitosis: cell division`;

/**
 * Paste text or choose a file, check the cards found, then add them all to the deck.
 * Everything happens in the browser; see packages/shared/src/cardImport.js.
 * @param {{ onAdd: (cards: { front: string, back: string, category?: string }[]) => void, onClose: () => void }} props
 */
export default function ImportCards({ onAdd, onClose }) {
  const [source, setSource] = useState({ text: '', rows: undefined, fileName: null });
  const [draft, setDraft] = useState(null); // the cards, once the person has edited them
  const [reading, setReading] = useState(false);
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  const found = useMemo(() => parseCards(source.text, { rows: source.rows }), [source]);
  const cards = draft ?? found.cards;

  const setText = (text) => {
    setSource({ text, rows: undefined, fileName: null });
    setDraft(null);
    setError(null);
  };

  const openFile = async (file) => {
    if (!file) return;
    setReading(true);
    setError(null);
    try {
      const { text, rows } = await readImportFile(file);
      setSource({ text, rows, fileName: file.name });
      setDraft(null);
    } catch (err) {
      setError(err instanceof ImportError ? err.message : 'That file could not be read.');
      if (!(err instanceof ImportError)) console.warn('Import failed', err);
    } finally {
      setReading(false);
    }
  };

  const edit = (fn) => setDraft((d) => fn([...(d ?? found.cards)]));
  const change = (i, fields) =>
    edit((list) => list.map((c, j) => (j === i ? { ...c, ...fields } : c)));
  const remove = (i) => edit((list) => list.filter((_, j) => j !== i));
  const swap = () => edit((list) => list.map((c) => ({ ...c, front: c.back, back: c.front })));

  const ready = cards.filter((c) => c.front.trim() && c.back.trim());

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-stone-900/30 p-2 backdrop-blur-sm sm:p-4"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        data-testid="import-dialog"
        className="flex max-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_24px_60px_-12px_rgba(28,25,23,0.35)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-4 py-3 sm:px-5">
          <h2 id="import-title" className="text-lg font-semibold text-stone-900">
            Import cards
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 place-items-center rounded-lg text-stone-500 hover:bg-stone-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 sm:p-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              openFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-xl border-2 border-dashed p-3 transition ${
              dragging ? 'border-indigo-400 bg-indigo-50' : 'border-stone-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-stone-600">
                Paste questions and answers, or choose a Word, PDF, CSV or text file.
              </p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={reading}
                data-testid="import-choose-file"
                className="flex h-9 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50 disabled:opacity-50"
              >
                <FileUp size={16} aria-hidden="true" />
                {reading ? 'Reading…' : 'Choose a file'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept={IMPORT_ACCEPT}
                className="hidden"
                data-testid="import-file"
                onChange={(e) => {
                  openFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
            {source.fileName && (
              <p className="mt-2 text-xs text-stone-500" data-testid="import-file-name">
                From <span className="font-medium text-stone-700">{source.fileName}</span>. You can
                edit the text below.
              </p>
            )}
            <textarea
              value={source.text}
              onChange={(e) => setText(e.target.value)}
              placeholder={EXAMPLE}
              aria-label="Text to import"
              data-testid="import-text"
              rows={7}
              className="mt-2 w-full resize-y rounded-lg border border-stone-200 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-indigo-400"
            />
            {error && (
              <p role="alert" className="mt-1 text-sm text-red-600">
                {error}
              </p>
            )}
            <details className="mt-1 text-xs text-stone-500">
              <summary className="cursor-pointer select-none">What can be imported?</summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                <li>
                  <code>Q: …</code> and <code>A: …</code> on their own lines (also “Question 1:”,
                  “Answer:”)
                </li>
                <li>
                  One card per line: <code>question - answer</code>, <code>term: definition</code>,{' '}
                  <code>word = meaning</code>, or separated by a tab
                </li>
                <li>Numbered questions, with the answer on the lines below</li>
                <li>
                  A table with two columns (a third column called “Category” is kept too), from
                  Word, a spreadsheet saved as CSV, or copied from Excel
                </li>
              </ul>
            </details>
          </div>

          {source.text.trim() && (
            <section aria-label="Cards found">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-stone-800" data-testid="import-summary">
                  {cards.length
                    ? `${cards.length} ${cards.length === 1 ? 'card' : 'cards'} found${
                        found.format && !draft ? `, as ${FORMAT_NAMES[found.format]}` : ''
                      }`
                    : 'No cards found yet. Put each question with its answer, as in the examples.'}
                </p>
                {cards.length > 0 && (
                  <button
                    type="button"
                    onClick={swap}
                    className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-stone-600 hover:bg-stone-100"
                  >
                    <ArrowLeftRight size={15} aria-hidden="true" /> Swap front and back
                  </button>
                )}
              </div>
              {found.truncated && !draft && (
                <p className="mt-1 text-xs text-amber-700">
                  Only the first {MAX_IMPORT_CARDS} cards are imported at a time.
                </p>
              )}
              <ol className="mt-2 grid gap-2" data-testid="import-preview">
                {cards.map((c, i) => (
                  <li
                    key={i}
                    className="grid grid-cols-[auto_1fr_auto] items-start gap-2 rounded-xl border border-stone-200 p-2 sm:grid-cols-[auto_1fr_1fr_auto]"
                  >
                    <span className="w-6 pt-2 text-right text-xs text-stone-400">{i + 1}</span>
                    <textarea
                      value={c.front}
                      onChange={(e) => change(i, { front: e.target.value })}
                      aria-label={`Card ${i + 1} front`}
                      rows={1}
                      className="field-sizing-content min-h-9 resize-none rounded-lg border border-stone-200 px-2 py-1.5 text-sm outline-none focus:border-indigo-400"
                    />
                    <button
                      type="button"
                      onClick={() => remove(i)}
                      aria-label={`Leave out card ${i + 1}`}
                      className="row-span-2 grid h-9 w-9 place-items-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-red-600 sm:order-last sm:row-span-1"
                    >
                      <Trash2 size={16} />
                    </button>
                    <textarea
                      value={c.back}
                      onChange={(e) => change(i, { back: e.target.value })}
                      aria-label={`Card ${i + 1} back`}
                      rows={1}
                      className="field-sizing-content col-start-2 min-h-9 resize-none rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-sm outline-none focus:border-indigo-400 sm:col-start-auto"
                    />
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-stone-100 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-xl px-4 text-sm font-medium text-stone-700 hover:bg-stone-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!ready.length}
            onClick={() => onAdd(ready)}
            data-testid="import-add"
            className="h-10 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500 disabled:opacity-40 disabled:shadow-none"
          >
            {ready.length
              ? `Add ${ready.length} ${ready.length === 1 ? 'card' : 'cards'}`
              : 'Add cards'}
          </button>
        </div>
      </div>
    </div>
  );
}
