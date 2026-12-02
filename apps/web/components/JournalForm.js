'use client';

import { useState } from 'react';
import { NotebookPen } from 'lucide-react';
import { addEntry } from '@/lib/journal';
import { useAuth } from '@/lib/auth';

const FIELDS = [
  ['learned', 'What I learned'],
  ['hard', 'What was hard'],
  ['next', 'What I will do next'],
];

/** A short reflection after a study session. Private unless the student shares it. */
export default function JournalForm({ roomId, onSaved }) {
  const { status, user } = useAuth();
  const signedIn = status === 'signedIn';
  const [entry, setEntry] = useState({ learned: '', hard: '', next: '', confidence: 3 });
  const [shared, setShared] = useState(false);
  const [state, setState] = useState('editing'); // editing | saving | saved
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setState('saving');
    const err = await addEntry(
      { ...entry, roomId, shared: signedIn && shared },
      signedIn ? user.id : null,
    );
    if (err) {
      setError(err);
      setState('editing');
      return;
    }
    setState('saved');
    onSaved?.();
  };

  if (state === 'saved') {
    return (
      <p
        className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800"
        data-testid="journal-saved"
      >
        Saved to your journal{shared && signedIn ? ' and shared with the deck owner' : ''}.
      </p>
    );
  }

  return (
    <form
      onSubmit={save}
      className="rounded-2xl border border-stone-200 bg-white p-5 text-left shadow-sm"
      data-testid="journal-form"
    >
      <p className="mb-3 flex items-center gap-2 font-semibold text-stone-900">
        <NotebookPen size={18} /> Journal
      </p>
      {FIELDS.map(([key, label]) => (
        <label key={key} className="mb-3 block text-sm font-medium text-stone-600">
          {label}
          <textarea
            value={entry[key]}
            onChange={(e) => setEntry({ ...entry, [key]: e.target.value.slice(0, 2000) })}
            rows={2}
            data-testid={`journal-${key}`}
            className="mt-1 w-full resize-none rounded-xl border border-stone-200 px-3 py-2 text-stone-800 outline-none focus:border-indigo-400"
          />
        </label>
      ))}
      <p className="mb-1 text-sm font-medium text-stone-600">How confident do you feel?</p>
      <div className="mb-4 flex gap-1.5" role="radiogroup" aria-label="Confidence">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={entry.confidence === n}
            onClick={() => setEntry({ ...entry, confidence: n })}
            data-testid={`confidence-${n}`}
            className={`h-9 w-9 rounded-full text-sm font-semibold ${
              entry.confidence === n
                ? 'bg-indigo-600 text-white'
                : 'border border-stone-200 text-stone-600 hover:bg-stone-50'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {signedIn ? (
          <label className="flex items-center gap-2 text-sm text-stone-600">
            <input
              type="checkbox"
              checked={shared}
              onChange={(e) => setShared(e.target.checked)}
              data-testid="journal-share"
              className="accent-indigo-600"
            />
            Share with the deck owner (your tutor)
          </label>
        ) : (
          <span className="text-xs text-stone-500">Private to this browser. Sign in to share.</span>
        )}
        <button
          type="submit"
          disabled={state === 'saving' || !Object.values(entry).some((v) => String(v).trim())}
          data-testid="journal-save"
          className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-40"
        >
          {state === 'saving' ? 'Saving…' : 'Save entry'}
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </form>
  );
}
