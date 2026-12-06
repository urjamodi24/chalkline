'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { randomId } from '@chalkline/shared';
import { useAuth } from './auth';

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
 * Who is drawing. Signed-in people use their account id, name and colour.
 * Guests pick a name, and we keep a random id and colour for them in localStorage.
 * @returns {[{ id: string, name: string, color: string } | null, (name: string) => { id: string, name: string, color: string }, boolean]}
 *   the user (null until named), a function to set the name, and whether storage has been read yet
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
      return saved?.id && saved?.name ? saved : null;
    } catch {
      return null; // broken storage: ask for a name again
    }
  }, [raw]);

  const setName = useCallback(
    (name) => {
      const next = {
        id: user?.id || randomId(12),
        color: user?.color || CURSOR_COLORS[Math.floor(Math.random() * CURSOR_COLORS.length)],
        name: name.trim().slice(0, 32),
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
  // Built from plain values, so a token refresh does not look like a new person.
  const member = useMemo(
    () => (memberId ? { id: memberId, name: memberName, color: memberColor } : null),
    [memberId, memberName, memberColor],
  );

  if (member) return [member, setName, true];
  const ready = raw !== undefined && auth.status !== 'loading';
  return [user, setName, ready];
}
