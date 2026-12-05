'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LayoutTemplate, Plus, Trash2, X } from 'lucide-react';
import { randomId } from '@chalkline/shared';
import { useMyItems } from '@/lib/localStore';
import { useAuth } from '@/lib/auth';
import { createRoom, deleteRoom, leaveRoom, listMyRooms } from '@/lib/rooms';

/**
 * The list page for decks or quizzes: the ones saved to your account plus the ones opened
 * in this browser. Owners can delete; anything else can be removed from the list.
 *
 * @param {object} p
 * @param {'deck' | 'quiz'} p.kind
 * @param {string} p.heading
 * @param {string} p.intro
 * @param {import('react').ComponentType<any>} p.Icon
 * @param {string} p.empty
 */
export default function RoomList({ kind, heading, intro, Icon, empty }) {
  const router = useRouter();
  const plural = `${kind}s`;
  const base = kind === 'deck' ? '/d' : '/q';
  const { items: localItems, forget } = useMyItems(`${kind === 'deck' ? 'decks' : 'quizzes'}`);
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const [accountItems, setAccountItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    if (!userId) return;
    listMyRooms(kind, userId).then(({ data }) => data && setAccountItems(data));
  }, [kind, userId]);
  useEffect(load, [load]);

  const items = useMemo(() => {
    if (localItems === undefined) return undefined;
    const fromAccount = (userId ? accountItems : []).map((r) => ({
      id: r.id,
      title: r.title,
      openedAt: Date.parse(r.updated_at),
      mine: r.owner_id === userId,
      saved: true,
    }));
    const seen = new Set(fromAccount.map((d) => d.id));
    return [...fromAccount, ...localItems.filter((d) => !seen.has(d.id))].sort(
      (a, b) => b.openedAt - a.openedAt,
    );
  }, [localItems, accountItems, userId]);

  const create = async () => {
    setBusy(true);
    setError(null);
    const id = randomId(10);
    if (userId) {
      const { error: err } = await createRoom(kind, id);
      if (err) {
        setBusy(false);
        setError(`Could not save the new ${kind} to your account: ${err.message}`);
        return;
      }
    }
    router.push(`${base}/${id}`);
  };

  const remove = async (item) => {
    setError(null);
    if (item.mine) {
      if (
        !window.confirm(
          `Delete "${item.title || `Untitled ${kind}`}" for everyone? This cannot be undone.`,
        )
      ) {
        return;
      }
      const { error: err } = await deleteRoom(item.id);
      if (err) {
        setError(err.message);
        return;
      }
    } else if (item.saved && userId) {
      await leaveRoom(item.id, userId);
    }
    forget(item.id);
    setAccountItems((list) => list.filter((r) => r.id !== item.id));
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">{heading}</h1>
          <p className="mt-1 text-stone-600">{intro}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/templates?kind=${kind}`}
            data-testid={`${kind}-from-template`}
            className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 font-medium text-stone-700 hover:bg-stone-50"
          >
            <LayoutTemplate size={18} /> Start from a template
          </Link>
          <button
            type="button"
            onClick={create}
            disabled={busy || status === 'loading'}
            data-testid={`new-${kind}`}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500 disabled:opacity-60"
          >
            <Plus size={18} /> New {kind}
          </button>
        </div>
      </div>

      {error && (
        <p
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}

      {items === undefined ? null : items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500">
          <Icon className="mx-auto mb-3 text-stone-400" />
          {empty}{' '}
          <Link
            href={`/templates?kind=${kind}`}
            className="font-medium text-indigo-600 hover:underline"
          >
            Or start from a template.
          </Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2" data-testid={`${kind}-list`}>
          {items.map((d) => (
            <li key={d.id} className="group relative">
              <Link
                href={`${base}/${d.id}`}
                className="block rounded-2xl border border-stone-200 bg-white p-5 pr-14 shadow-sm transition hover:border-indigo-300 hover:shadow"
              >
                <span className="block font-semibold text-stone-900">
                  {d.title || `Untitled ${kind}`}
                </span>
                <span className="mt-1 block text-sm text-stone-500">
                  Opened {new Date(d.openedAt).toLocaleDateString()}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => remove(d)}
                aria-label={
                  d.mine
                    ? `Delete ${d.title || kind}`
                    : `Remove ${d.title || kind} from my ${plural}`
                }
                title={d.mine ? `Delete ${kind}` : 'Remove from list'}
                data-testid={`remove-${kind}`}
                className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
              >
                {d.mine ? <Trash2 size={16} /> : <X size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
