'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Gamepad2, GraduationCap, Share2, Trash2 } from 'lucide-react';
import { dueQueue } from '@chalkline/shared';
import { useDeck } from '@/lib/useDeck';
import { useMyDecks } from '@/lib/localStore';
import { useProgress } from '@/lib/progress';
import { useNow } from '@/lib/useNow';
import { useSavedRoom } from '@/lib/useSavedRoom';
import { updateRoom } from '@/lib/rooms';
import PrivateNotice from './PrivateNotice';

function CardRow({ card, index, onChange, onDelete }) {
  return (
    <li
      className="group grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-[2rem_1fr_1fr_auto]"
      data-testid="card-row"
    >
      <span className="pt-2 font-mono text-xs text-stone-400">{index + 1}</span>
      <textarea
        value={card.front}
        onChange={(e) => onChange({ front: e.target.value })}
        rows={2}
        aria-label={`Card ${index + 1} front`}
        className="resize-none rounded-lg border border-transparent px-2 py-1.5 font-medium text-stone-900 outline-none hover:border-stone-200 focus:border-indigo-400"
      />
      <textarea
        value={card.back}
        onChange={(e) => onChange({ back: e.target.value })}
        rows={2}
        aria-label={`Card ${index + 1} back`}
        className="resize-none rounded-lg border border-transparent px-2 py-1.5 text-stone-700 outline-none hover:border-stone-200 focus:border-indigo-400"
      />
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Delete card ${index + 1}`}
        className="grid h-9 w-9 place-items-center self-start rounded-lg text-stone-400 opacity-0 hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

/** Edit a deck's title and cards. Everyone with the link sees edits live. */
export default function DeckEditor({ deckId }) {
  const { denied, ready, title, cards, setTitle, addCard, updateCard, deleteCard } =
    useDeck(deckId);
  const { saved } = useSavedRoom('deck', deckId);
  const [progress] = useProgress(deckId);
  const { remember } = useMyDecks();
  const now = useNow();
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [copied, setCopied] = useState(false);
  const frontRef = useRef(null);

  // Keep this deck in "My decks", with its latest title.
  useEffect(() => {
    if (ready) remember(deckId, title);
  }, [ready, deckId, title, remember]);

  // Copy the title to the account's deck list (only the owner's copy changes).
  useEffect(() => {
    if (!ready || !saved) return;
    const t = setTimeout(() => updateRoom(deckId, { title }), 800);
    return () => clearTimeout(t);
  }, [ready, saved, deckId, title]);

  const due = progress && now ? dueQueue(cards, progress, now).length : 0;

  const submit = (e) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    addCard(front.trim(), back.trim());
    setFront('');
    setBack('');
    frontRef.current?.focus();
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      window.prompt('Copy this link to share the deck', window.location.href);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (denied) return <PrivateNotice what="deck" />;

  return (
    <main className="mx-auto w-full max-w-4xl px-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled deck"
          aria-label="Deck title"
          data-testid="deck-title"
          disabled={!ready}
          className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 py-1 text-3xl font-semibold tracking-tight text-stone-900 outline-none placeholder:text-stone-300 hover:border-stone-200 focus:border-indigo-400"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={share}
            className="flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            {copied ? <Check size={17} /> : <Share2 size={17} />}
            {copied ? 'Link copied' : 'Share'}
          </button>
          <Link
            href={`/d/${deckId}/games`}
            data-testid="games"
            className={`flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50 ${
              cards.length === 0 ? 'pointer-events-none opacity-40' : ''
            }`}
          >
            <Gamepad2 size={17} /> Games
          </Link>
          <Link
            href={`/d/${deckId}/study`}
            aria-disabled={cards.length === 0}
            data-testid="study"
            className={`flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500 ${
              cards.length === 0 ? 'pointer-events-none opacity-40' : ''
            }`}
          >
            <GraduationCap size={17} /> Study {due > 0 ? `(${due} due)` : ''}
          </Link>
        </div>
      </div>
      <p className="px-2 text-sm text-stone-500" data-testid="card-count">
        {ready ? `${cards.length} ${cards.length === 1 ? 'card' : 'cards'}` : 'Connecting…'}
      </p>

      <form
        onSubmit={submit}
        className="mt-6 grid gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 sm:grid-cols-[1fr_1fr_auto]"
      >
        <textarea
          ref={frontRef}
          value={front}
          onChange={(e) => setFront(e.target.value)}
          placeholder="Front, e.g. der Hund"
          aria-label="New card front"
          data-testid="new-front"
          rows={2}
          className="resize-none rounded-xl border border-stone-200 bg-white px-3 py-2 outline-none focus:border-indigo-400"
        />
        <textarea
          value={back}
          onChange={(e) => setBack(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) submit(e);
          }}
          placeholder="Back, e.g. the dog"
          aria-label="New card back"
          data-testid="new-back"
          rows={2}
          className="resize-none rounded-xl border border-stone-200 bg-white px-3 py-2 outline-none focus:border-indigo-400"
        />
        <button
          type="submit"
          disabled={!ready || !front.trim() || !back.trim()}
          data-testid="add-card"
          className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white disabled:opacity-30"
        >
          Add card
        </button>
      </form>

      <ul className="mt-6 grid gap-3">
        {cards.map((c, i) => (
          <CardRow
            key={c.id}
            card={c}
            index={i}
            onChange={(fields) => updateCard(c.id, fields)}
            onDelete={() => deleteCard(c.id)}
          />
        ))}
      </ul>
    </main>
  );
}
