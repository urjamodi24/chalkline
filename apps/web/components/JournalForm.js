'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NotebookPen } from 'lucide-react';
import { addEntry } from '@/lib/journal';
import { useAuth } from '@/lib/auth';
import { useShareTargets } from '@/lib/tutors';
import ShareChoice, { PRIVATE, sharedText } from './ShareChoice';

const FIELDS = [
  ['learned', 'What I learned'],
  ['hard', 'What was hard'],
  ['next', 'What I will do next'],
];

/** The last person this browser shared an entry with, offered first next time. */
const LAST_SHARE = 'chalkline:journal-share';

/**
 * A short reflection, after a study session or a quiz, or from the Progress page.
 * Private unless the student picks someone to share it with: one of their tutors, or the
 * person who made the deck or quiz it is about.
 * @param {{ roomId?: string | null, about?: string, onSaved?: () => void }} props
 */
export default function JournalForm({ roomId = null, about = 'session', onSaved }) {
  const { status, user } = useAuth();
  const pathname = usePathname();
  const signedIn = status === 'signedIn';
  const { ready, targets, tutorsAvailable } = useShareTargets(signedIn ? user.id : null, roomId);
  const [entry, setEntry] = useState({ learned: '', hard: '', next: '', confidence: 3 });
  const [picked, setPicked] = useState(null); // null: the remembered choice, if still possible
  const [state, setState] = useState('editing'); // editing | saving | saved
  const [error, setError] = useState('');

  const remembered =
    typeof window !== 'undefined' ? localStorage.getItem(LAST_SHARE) || PRIVATE : PRIVATE;
  const choice = picked ?? (targets.some((t) => t.key === remembered) ? remembered : PRIVATE);
  const target = targets.find((t) => t.key === choice) || null;
  const [savedWith, setSavedWith] = useState(null);

  const save = async (e) => {
    e.preventDefault();
    setState('saving');
    const err = await addEntry(
      { ...entry, roomId, shared: Boolean(target), sharedWith: target?.sharedWith ?? null },
      signedIn ? user.id : null,
    );
    if (err) {
      setError(err);
      setState('editing');
      return;
    }
    if (signedIn) localStorage.setItem(LAST_SHARE, choice);
    setSavedWith(target);
    setState('saved');
    onSaved?.();
  };

  if (state === 'saved') {
    return (
      <p
        className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800"
        data-testid="journal-saved"
      >
        Saved to your journal.{' '}
        {savedWith
          ? `${savedWith.name} can read it now.`
          : signedIn
            ? 'Only you can see it.'
            : 'It is kept in this browser.'}
      </p>
    );
  }

  let shareNote = null;
  if (!signedIn) {
    shareNote = (
      <span className="text-xs text-stone-500">
        Private to this browser.{' '}
        <Link
          href={`/login?next=${encodeURIComponent(pathname)}`}
          className="font-medium text-indigo-600 hover:underline"
        >
          Sign in
        </Link>{' '}
        to share it with your tutor.
      </span>
    );
  } else if (ready && targets.length === 0) {
    shareNote = (
      <span className="text-xs text-stone-500" data-testid="journal-no-tutor">
        Only you will see this.{' '}
        {tutorsAvailable
          ? 'To share entries, ask your tutor for their Chalkline invite link and open it.'
          : 'Sharing with a tutor is not switched on yet.'}
      </span>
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
        <span className="text-sm font-normal text-stone-500">How did this {about} go?</span>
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
        {shareNote ?? (
          <div className="grid gap-1 text-sm text-stone-600">
            <label htmlFor="journal-share">Who can read it?</label>
            <ShareChoice
              id="journal-share"
              testId="journal-share"
              value={choice}
              onChange={setPicked}
              targets={targets}
            />
            <span className="text-xs text-stone-500" data-testid="journal-share-note">
              {sharedText(target)}
              {target ? '.' : ' entry.'}
            </span>
          </div>
        )}
        <button
          type="submit"
          disabled={state === 'saving' || !FIELDS.some(([key]) => entry[key].trim())}
          data-testid="journal-save"
          className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-40"
        >
          {state === 'saving' ? 'Saving…' : target ? `Save and share` : 'Save entry'}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  );
}
