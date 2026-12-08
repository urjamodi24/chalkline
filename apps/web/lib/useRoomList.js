'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { listMyRooms, savedRoomIds } from './rooms';
import { PAGE_SIZE, usePaged } from './paging';
import { ROOMS_SAVED } from './saveGuestRooms';

const matches = (title, search) =>
  !search.trim() || (title || '').toLowerCase().includes(search.trim().toLowerCase());

/**
 * The "My boards / decks / quizzes" list, in two parts, each 20 at a time:
 * - `account`: rooms saved to the signed-in person's account, paged by the database;
 * - `local`: rooms opened in this browser that are not in the account (all of a guest's).
 * Both are filtered by `search` (titles).
 * @param {'board' | 'deck' | 'quiz'} kind
 * @param {string | null} userId
 * @param {string} search
 * @param {{ id: string, title?: string, openedAt: number }[] | undefined} localItems  undefined until read
 */
export function useRoomList(kind, userId, search, localItems) {
  // Bumped when a guest's rooms have just been saved to the account at sign-in.
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const onSaved = () => setVersion((v) => v + 1);
    window.addEventListener(ROOMS_SAVED, onSaved);
    return () => window.removeEventListener(ROOMS_SAVED, onSaved);
  }, []);

  const fetchPage = useMemo(
    () =>
      userId
        ? async (offset) => {
            const r = await listMyRooms(kind, userId, { offset, limit: PAGE_SIZE, search });
            return {
              items: r.data || [],
              more: r.more,
              total: r.total,
              error: r.error?.message ?? null,
            };
          }
        : null,
    // version: load again after the sign-in save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [kind, userId, search, version],
  );
  const account = usePaged(fetchPage);

  // Which of this browser's rooms are already in the account (asked once per list of ids).
  const localIds = useMemo(() => (localItems || []).map((d) => d.id).join(','), [localItems]);
  const [saved, setSaved] = useState({ key: null, ids: new Set() });
  useEffect(() => {
    if (!userId || !localIds) return;
    let cancelled = false;
    savedRoomIds(localIds.split(','), userId).then(
      (ids) => !cancelled && setSaved({ key: `${userId}|${localIds}`, ids }),
    );
    return () => {
      cancelled = true;
    };
  }, [userId, localIds, version]);
  const savedReady = !userId || !localIds || saved.key === `${userId}|${localIds}`;

  const [shown, setShown] = useState({ search, count: PAGE_SIZE });
  const localCount = shown.search === search ? shown.count : PAGE_SIZE;
  const localAll = useMemo(() => {
    if (!localItems || !savedReady) return undefined;
    return localItems.filter((d) => !(userId && saved.ids.has(d.id)) && matches(d.title, search));
  }, [localItems, savedReady, saved, userId, search]);

  const loadMoreLocal = useCallback(
    () => setShown({ search, count: localCount + PAGE_SIZE }),
    [search, localCount],
  );

  return {
    account: {
      ...account,
      // Guests have no account list.
      items: userId ? account.items : [],
    },
    local: {
      items: localAll?.slice(0, localCount),
      total: localAll?.length ?? 0,
      more: (localAll?.length ?? 0) > localCount,
      loadMore: loadMoreLocal,
    },
  };
}
