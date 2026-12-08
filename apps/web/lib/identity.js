'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { randomId } from '@chalkline/shared';
import { useAuth } from './auth';
import { safeGuestAvatar } from './avatars';

/** Cursor colours. Each guest gets one at random and keeps it on this device. */
export const CURSOR_COLORS = [
  '#e4572e',
  '#2e86ab',
  '#3bb273',
  '#9b5de5',
  '#f29e4c',
  '#e84855',
  '#118ab2',
];

const KEY = 'chalkline:user';
const CHANGE = 'chalkline:user-change';

function subscribe(onChange) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

/**
 * Who is drawing. Signed-in people use their account id, name, colour and avatar.
 * Guests pick a name (and optionally a drawn avatar), and we keep a random id and colour for
 * them in localStorage.
 * @typedef {{ id: string, name: string, color: string, avatar: string | null }} Person
 * @returns {[Person | null, (name: string, avatar?: string | null) => Person, boolean]}
 *   the user (null until named), a function to set the name (and avatar, when given), and
 *   whether storage has been read yet
 */
export function useIdentity() {
  // undefined on the server, a string or null in the browser
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY),
    () => undefined,
  );

  const user = useMemo(() => {
    try {
      const saved = JSON.parse(raw || 'null');
      return saved?.id && saved?.name ? { ...saved, avatar: safeGuestAvatar(saved.avatar) } : null;
    } catch {
      return null; // broken storage: ask for a name again
    }
  }, [raw]);

  const setName = useCallback(
    (name, avatar) => {
      const next = {
        id: user?.id || randomId(12),
        color: user?.color || CURSOR_COLORS[Math.floor(Math.random() * CURSOR_COLORS.length)],
        name: name.trim().slice(0, 32),
        avatar: safeGuestAvatar(avatar === undefined ? user?.avatar : avatar),
      };
      localStorage.setItem(KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE));
      return next;
    },
    [user],
  );

  const auth = useAuth();
  const memberId = auth.status === 'signedIn' ? auth.user.id : null;
  const memberName = auth.profile?.display_name || auth.user?.email?.split('@')[0] || 'Me';
  const memberColor = auth.profile?.color || '#4f46e5';
  const memberAvatar = auth.profile?.avatar_url || null;
  // Built from plain values, so a token refresh does not look like a new person.
  const member = useMemo(
    () =>
      memberId
        ? { id: memberId, name: memberName, color: memberColor, avatar: memberAvatar }
        : null,
    [memberId, memberName, memberColor, memberAvatar],
  );

  if (member) return [member, setName, true];
  const ready = raw !== undefined && auth.status !== 'loading';
  return [user, setName, ready];
}
