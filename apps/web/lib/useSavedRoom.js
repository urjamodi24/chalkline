'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './auth';
import { createRoom, getRoom, joinRoom } from './rooms';

/**
 * Connects an open board, deck or quiz with the signed-in person's account.
 * - A board or deck saved by someone else, open to anyone with the link, is added to your list.
 *   (Quizzes are not: students should not see a tutor's quizzes in their list.)
 * - A room not saved by anyone yet can be saved to your account with `save()`, if this
 *   browser started it.
 *
 * @param {'board' | 'deck' | 'quiz'} kind
 * @param {string} id
 * @returns {{ saved: boolean | null, save: () => Promise<string | null>, room: object | null,
 *             isOwner: boolean, refresh: () => void }}
 *   saved is null while unknown or when signed out
 */
export function useSavedRoom(kind, id) {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const [room, setRoom] = useState(undefined); // undefined: not loaded yet
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await getRoom(id);
      if (cancelled || error) return;
      if (data && data.visibility === 'link' && kind !== 'quiz' && data.owner_id !== userId) {
        await joinRoom(id, userId);
      }
      if (!cancelled) setRoom(data ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, id, kind, version]);

  const save = useCallback(async () => {
    const { error } = await createRoom(kind, id);
    if (error) return error.message;
    setVersion((v) => v + 1);
    return null;
  }, [kind, id]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const known = userId && room !== undefined;

  return {
    saved: known ? room !== null : null,
    save,
    room: known ? room : null,
    isOwner: Boolean(known && room && room.owner_id === userId),
    refresh,
  };
}
