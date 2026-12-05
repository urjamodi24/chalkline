'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, LogOut, LayoutDashboard, LayoutTemplate } from 'lucide-react';
import { randomId } from '@chalkline/shared';
import { useAuth } from '@/lib/auth';
import PageLoader from './Loader';
import { createRoom, deleteRoom, leaveRoom, listMyRooms, updateRoom } from '@/lib/rooms';

/** Who can open a board: 'edit' and 'view' are open to anyone with the link. */
const sharingOf = (room) =>
  room.visibility === 'private' ? 'private' : room.link_access === 'view' ? 'view' : 'edit';
const SHARING_FIELDS = {
  edit: { visibility: 'link', link_access: 'edit' },
  view: { visibility: 'link', link_access: 'view' },
  private: { visibility: 'private', link_access: 'edit' },
};

function BoardRow({ room, mine, onRename, onSharing, onRemove }) {
  const [title, setTitle] = useState(room.title);
  return (
    <li
      className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 pl-4 shadow-sm"
      data-testid="board-row"
    >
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
        <select
          value={sharingOf(room)}
          onChange={(e) => onSharing(SHARING_FIELDS[e.target.value])}
          aria-label="Who can open this board"
          data-testid="visibility-toggle"
          className="rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50"
        >
          <option value="edit">Anyone with the link can draw</option>
          <option value="view">Anyone with the link can view</option>
          <option value="private">Private: only you and people you add</option>
        </select>
      )}
      <Link
        href={`/b/${room.id}`}
        className="rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-stone-700"
      >
        Open
      </Link>
      <button
        type="button"
        onClick={onRemove}
        aria-label={mine ? 'Delete board' : 'Remove from my boards'}
        title={mine ? 'Delete board' : 'Remove from my boards'}
        className="grid h-8 w-8 place-items-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
      >
        {mine ? <Trash2 size={16} /> : <LogOut size={16} />}
      </button>
    </li>
  );
}

/** The signed-in person's boards: the ones they made and the ones they joined. */
export default function MyBoards() {
  const { status, user } = useAuth();
  const router = useRouter();
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error: err } = await listMyRooms('board', user.id);
    if (err) setError(err.message);
    else setRooms(data);
  }, [user]);

  useEffect(() => {
    // Loading from the database is the external system this effect syncs with.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const newBoard = async () => {
    const id = randomId(10);
    if (user) {
      const { error: err } = await createRoom('board', id, '');
      if (err) return setError(err.message);
    }
    router.push(`/b/${id}`);
  };

  const change = async (promise) => {
    const { error: err } = await promise;
    if (err) setError(err.message);
    load();
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-6 pb-16">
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

      {status === 'signedOut' || status === 'disabled' ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-600">
          {status === 'disabled' ? (
            'Accounts are not set up yet, so boards are not saved to a list. Share links still work.'
          ) : (
            <>
              <Link
                href="/login?next=/boards"
                className="font-medium text-indigo-600 hover:underline"
              >
                Sign in
              </Link>{' '}
              to keep a list of your boards on every device. You can still start a board as a guest.
            </>
          )}
        </div>
      ) : rooms === null ? (
        <PageLoader label="Loading your boards…" className="min-h-[40vh]" />
      ) : rooms.length === 0 ? (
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
        <ul className="mt-8 grid gap-3">
          {rooms.map((r) => {
            const mine = r.owner_id === user.id;
            return (
              <BoardRow
                key={r.id}
                room={r}
                mine={mine}
                onRename={(title) => change(updateRoom(r.id, { title }))}
                onSharing={(fields) => change(updateRoom(r.id, fields))}
                onRemove={() => {
                  if (!mine) return change(leaveRoom(r.id, user.id));
                  if (window.confirm('Delete this board and its replay for everyone?')) {
                    change(deleteRoom(r.id));
                  }
                }}
              />
            );
          })}
        </ul>
      )}
    </main>
  );
}
