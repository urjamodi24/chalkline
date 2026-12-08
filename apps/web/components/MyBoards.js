'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, LogOut, LayoutDashboard, LayoutTemplate, X } from 'lucide-react';
import { randomId } from '@chalkline/shared';
import { useAuth } from '@/lib/auth';
import { useMyItems } from '@/lib/localStore';
import PageLoader from './Loader';
import { createRoom, deleteRoom, leaveRoom, updateRoom } from '@/lib/rooms';
import { useRoomList } from '@/lib/useRoomList';
import { PAGE_SIZE } from '@/lib/paging';
import LoadMore from './LoadMore';
import ListSearch from './ListSearch';

/** Who can open a board: 'edit' and 'view' are open to anyone with the link. */
const sharingOf = (room) =>
  room.visibility === 'private' ? 'private' : room.link_access === 'view' ? 'view' : 'edit';
const SHARING_FIELDS = {
  edit: { visibility: 'link', link_access: 'edit' },
  view: { visibility: 'link', link_access: 'view' },
  private: { visibility: 'private', link_access: 'edit' },
};

const rowClass =
  'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-stone-200 bg-white p-3 pl-4 shadow-sm';
const openClass =
  'rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-700';
const removeClass =
  'grid h-8 w-8 place-items-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600';

/** A board saved to an account (yours, or one you joined). */
function BoardRow({ room, mine, onRename, onSharing, onRemove }) {
  const [title, setTitle] = useState(room.title);
  return (
    <li className={rowClass} data-testid="board-row">
      <LayoutDashboard className="shrink-0 text-stone-400" size={20} />
      <div className="min-w-0 flex-1">
        {mine ? (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title !== room.title && onRename(title)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            placeholder="Untitled board"
            aria-label="Board name"
            className="w-full rounded-lg border border-transparent px-1 py-0.5 font-medium text-stone-900 outline-none hover:border-stone-200 focus:border-indigo-400"
          />
        ) : (
          <p className="px-1 font-medium text-stone-900">{room.title || 'Untitled board'}</p>
        )}
        <p className="px-1 text-xs text-stone-500">
          {mine ? 'Yours' : 'Shared with you'} · changed{' '}
          {new Date(room.updated_at).toLocaleDateString()}
        </p>
      </div>
      {mine && (
        // On phones the sharing choice gets its own line under the name.
        <select
          value={sharingOf(room)}
          onChange={(e) => onSharing(SHARING_FIELDS[e.target.value])}
          aria-label="Who can open this board"
          data-testid="visibility-toggle"
          className="order-last w-full min-w-0 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 sm:order-none sm:w-auto"
        >
          <option value="edit">Anyone with the link can draw</option>
          <option value="view">Anyone with the link can view</option>
          <option value="private">Private: only you and people you add</option>
        </select>
      )}
      <Link href={`/b/${room.id}`} className={openClass}>
        Open
      </Link>
      <button
        type="button"
        onClick={onRemove}
        aria-label={mine ? 'Delete board' : 'Remove from my boards'}
        title={mine ? 'Delete board' : 'Remove from my boards'}
        className={removeClass}
      >
        {mine ? <Trash2 size={16} /> : <LogOut size={16} />}
      </button>
    </li>
  );
}

/** A board opened in this browser but not saved to an account. */
function LocalBoardRow({ item, onRemove }) {
  return (
    <li className={rowClass} data-testid="board-row" data-local="true">
      <LayoutDashboard className="shrink-0 text-stone-400" size={20} />
      <div className="min-w-0 flex-1">
        <p className="truncate px-1 font-medium text-stone-900">{item.title || 'Untitled board'}</p>
        <p className="px-1 text-xs text-stone-500">
          In this browser · opened {new Date(item.openedAt).toLocaleDateString()}
        </p>
      </div>
      <Link href={`/b/${item.id}`} className={openClass}>
        Open
      </Link>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove from this list"
        title="Remove from this list (the board itself is kept)"
        className={removeClass}
      >
        <X size={16} />
      </button>
    </li>
  );
}

/**
 * The person's boards: the ones saved to their account (made or joined), plus the ones
 * opened in this browser, so guests can find their boards again too.
 */
export default function MyBoards() {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const router = useRouter();
  const { items: localItems, forget } = useMyItems('boards');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  // The account's boards 20 at a time, then boards only opened in this browser.
  const { account, local } = useRoomList('board', userId, search, localItems);
  const localOnly = local.items;

  const newBoard = async () => {
    const id = randomId(10);
    if (userId) {
      const { error: err } = await createRoom('board', id, '');
      if (err) return setError(`Could not save the new board to your account: ${err.message}`);
    }
    router.push(`/b/${id}`);
  };

  /** Applies a change; on success updates the row in place (null fields: remove the row). */
  const change = async (id, promise, fields) => {
    const { error: err } = await promise;
    if (err) {
      setError(err.message);
      account.reload();
      return;
    }
    account.setItems((list) =>
      fields
        ? list.map((r) => (r.id === id ? { ...r, ...fields } : r))
        : list.filter((r) => r.id !== id),
    );
  };

  const loading =
    status === 'loading' || localOnly === undefined || (userId !== null && account.items === null);
  const accountRooms = account.items || [];
  const empty = !loading && accountRooms.length === 0 && localOnly.length === 0;
  const total = (account.total ?? 0) + local.total;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-16 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">My boards</h1>
          <p className="mt-1 text-stone-600">Every board keeps its full stroke-by-stroke replay.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/templates?kind=board"
            data-testid="board-from-template"
            className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 font-medium text-stone-700 hover:bg-stone-50"
          >
            <LayoutTemplate size={18} /> Start from a template
          </Link>
          <button
            type="button"
            onClick={newBoard}
            data-testid="new-board"
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500"
          >
            <Plus size={18} /> New board
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-6 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      {status === 'signedOut' && (
        <p
          className="mt-6 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-900"
          data-testid="guest-boards-note"
        >
          These boards are saved, but listed in this browser only.{' '}
          <Link href="/login?next=/boards" className="font-medium underline">
            Sign in
          </Link>{' '}
          to keep the list on every device.
        </p>
      )}

      {(search !== '' || total > PAGE_SIZE) && (
        <ListSearch onSearch={setSearch} label="Search your boards" />
      )}

      {account.error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Your saved boards could not be loaded: {account.error}
        </p>
      )}

      {loading ? (
        <PageLoader label="Loading your boards…" className="min-h-[40vh]" />
      ) : empty && search ? (
        <p className="mt-8 text-stone-500" data-testid="no-matches">
          No boards called “{search}”.
        </p>
      ) : empty ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500">
          No boards yet. Start one, or open a board link someone shared with you.{' '}
          <Link
            href="/templates?kind=board"
            className="font-medium text-indigo-600 hover:underline"
          >
            Or start from a template.
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6" data-testid="board-list">
          {accountRooms.length > 0 && (
            <div>
              <ul className="grid gap-3">
                {accountRooms.map((r) => {
                  const mine = r.owner_id === userId;
                  return (
                    <BoardRow
                      key={r.id}
                      room={r}
                      mine={mine}
                      onRename={(title) => change(r.id, updateRoom(r.id, { title }), { title })}
                      onSharing={(fields) => change(r.id, updateRoom(r.id, fields), fields)}
                      onRemove={() => {
                        if (!mine) {
                          forget(r.id);
                          return change(r.id, leaveRoom(r.id, userId), null);
                        }
                        if (window.confirm('Delete this board and its replay for everyone?')) {
                          forget(r.id);
                          change(r.id, deleteRoom(r.id), null);
                        }
                      }}
                    />
                  );
                })}
              </ul>
              <LoadMore
                shown={accountRooms.length}
                total={account.total > PAGE_SIZE ? account.total : null}
                more={account.more}
                loading={account.loading}
                onClick={account.loadMore}
              />
            </div>
          )}
          {localOnly.length > 0 && (
            <div>
              <ul className="grid gap-3">
                {localOnly.map((d) => (
                  <LocalBoardRow key={d.id} item={d} onRemove={() => forget(d.id)} />
                ))}
              </ul>
              <LoadMore
                shown={localOnly.length}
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
