'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from './auth';
import { createRoom, joinRoom, roomVisibility } from './rooms';

/**
 * Connects an open board or deck with the signed-in person's account.
 * - A room saved by someone else, open to anyone with the link, is added to your list.
 * - A room not saved by anyone yet can be saved to your account with `save()`.
 *
 * @param {'board' | 'deck'} kind
 * @param {string} id
 * @returns {{ saved: boolean | null, save: () => Promise<string | null> }}
 *   saved is null while unknown or when signed out
 */
export function useSavedRoom(kind, id) {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      const { data: visibility, error } = await roomVisibility(id);
      if (cancelled || error) return;
      if (visibility === 'link') await joinRoom(id, userId);
      if (!cancelled) setSaved(visibility !== null);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, id]);

  const save = useCallback(async () => {
    const { error } = await createRoom(kind, id);
    if (error) return error.message;
    setSaved(true);
    return null;
  }, [kind, id]);

  return { saved: userId ? saved : null, save };
}
