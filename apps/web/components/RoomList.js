'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LayoutTemplate, Plus, Trash2, X } from 'lucide-react';
import { randomId } from '@chalkline/shared';
import { useMyItems } from '@/lib/localStore';
import { useAuth } from '@/lib/auth';
import { createRoom, deleteRoom, leaveRoom } from '@/lib/rooms';
import { useRoomList } from '@/lib/useRoomList';
import { PAGE_SIZE } from '@/lib/paging';
import LoadMore from './LoadMore';
import ListSearch from './ListSearch';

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const { account, local } = useRoomList(kind, userId, search, localItems);

  // The account's rooms (20 at a time), then the ones only opened in this browser.
  const accountItems = useMemo(
    () =>
      (account.items || []).map((r) => ({
        id: r.id,
        title: r.title,
        openedAt: Date.parse(r.updated_at),
        mine: r.owner_id === userId,
        saved: true,
      })),
    [account.items, userId],
  );
  const loading =
    status === 'loading' ||
    local.items === undefined ||
    (userId !== null && account.items === null);
  const items = loading ? undefined : [...accountItems, ...local.items];
  const total = (account.total ?? 0) + local.total;
  const searchable = search !== '' || total > PAGE_SIZE;

  const row = (d) => (
    <li key={d.id} className="group relative">
      <Link
        href={`${base}/${d.id}`}
        className="block rounded-2xl border border-stone-200 bg-white p-5 pr-14 shadow-sm transition hover:border-indigo-300 hover:shadow"
      >
        <span className="block font-semibold text-stone-900">{d.title || `Untitled ${kind}`}</span>
        <span className="mt-1 block text-sm text-stone-500">
          Opened {new Date(d.openedAt).toLocaleDateString()}
        </span>
      </Link>
      <button
        type="button"
        onClick={() => remove(d)}
        aria-label={
          d.mine ? `Delete ${d.title || kind}` : `Remove ${d.title || kind} from my ${plural}`
        }
        title={d.mine ? `Delete ${kind}` : 'Remove from list'}
        data-testid={`remove-${kind}`}
        className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
      >
        {d.mine ? <Trash2 size={16} /> : <X size={16} />}
      </button>
    </li>
  );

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
    account.setItems((list) => list.filter((r) => r.id !== item.id));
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

      {searchable && <ListSearch onSearch={setSearch} label={`Search your ${plural}`} />}

      {account.error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          Your saved {plural} could not be loaded: {account.error}
        </p>
      )}

      {items === undefined ? null : items.length === 0 && search ? (
        <p className="mt-8 text-stone-500" data-testid="no-matches">
          No {plural} called “{search}”.
        </p>
      ) : items.length === 0 ? (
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
        <div className="mt-8 grid gap-6" data-testid={`${kind}-list`}>
          {accountItems.length > 0 && (
            <div>
              <ul className="grid gap-3 sm:grid-cols-2">{accountItems.map(row)}</ul>
              <LoadMore
                shown={accountItems.length}
                total={account.total > PAGE_SIZE ? account.total : null}
                more={account.more}
                loading={account.loading}
                onClick={account.loadMore}
              />
            </div>
          )}
          {local.items.length > 0 && (
            <div>
              {userId && (
                <h2
                  className="mb-2 text-sm font-semibold text-stone-500"
                  data-testid="local-heading"
                >
                  Opened in this browser, not saved to your account
                </h2>
              )}
              <ul className="grid gap-3 sm:grid-cols-2">{local.items.map(row)}</ul>
              <LoadMore
                shown={local.items.length}
                total={local.total > PAGE_SIZE ? local.total : null}
                more={local.more}
                onClick={local.loadMore}
                testId="load-more-local"
              />
            </div>
          )}
        </div>
      )}
    </main>
  );
}
