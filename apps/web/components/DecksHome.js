'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Layers, Plus } from 'lucide-react';
import { randomId } from '@chalkline/shared';
import { useMyDecks } from '@/lib/localStore';
import { useAuth } from '@/lib/auth';
import { createRoom, listMyRooms } from '@/lib/rooms';

/** Lists the decks this browser has made or opened, and starts new ones. */
export default function DecksHome() {
  const router = useRouter();
  const { decks: localDecks } = useMyDecks();
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const [accountDecks, setAccountDecks] = useState([]);

  useEffect(() => {
    if (!userId) return;
    listMyRooms('deck', userId).then(({ data }) => data && setAccountDecks(data));
  }, [userId]);

  // Decks saved to the account, plus any opened only in this browser.
  const decks = useMemo(() => {
    if (localDecks === undefined) return undefined;
    const fromAccount = (userId ? accountDecks : []).map((r) => ({
      id: r.id,
      title: r.title,
      openedAt: Date.parse(r.updated_at),
    }));
    const seen = new Set(fromAccount.map((d) => d.id));
    return [...fromAccount, ...localDecks.filter((d) => !seen.has(d.id))].sort(
      (a, b) => b.openedAt - a.openedAt,
    );
  }, [localDecks, accountDecks, userId]);

  const newDeck = async () => {
    const id = randomId(10);
    if (userId) await createRoom('deck', id);
    router.push(`/d/${id}`);
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">Flashcards</h1>
          <p className="mt-1 text-stone-600">
            Make a deck, share its link with a student, and study with spaced repetition.
          </p>
        </div>
        <button
          type="button"
          onClick={newDeck}
          data-testid="new-deck"
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500"
        >
          <Plus size={18} /> New deck
        </button>
      </div>

      {decks === undefined ? null : decks.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500">
          <Layers className="mx-auto mb-3 text-stone-400" />
          No decks yet. Start one, or open a deck link someone shared with you.
        </div>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {decks.map((d) => (
            <li key={d.id}>
              <Link
                href={`/d/${d.id}`}
                className="block rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
              >
                <span className="block font-semibold text-stone-900">
                  {d.title || 'Untitled deck'}
                </span>
                <span className="mt-1 block text-sm text-stone-500">
                  Opened {new Date(d.openedAt).toLocaleDateString()}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
