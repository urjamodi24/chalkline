'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useAuth } from './auth';

/**
 * Data kept in this browser: the boards, decks and quizzes you opened, study progress, daily
 * activity, quiz results and journal entries.
 *
 * Each account has its own copy ("chalkline:u:<user id>:<name>"), and guests have theirs
 * ("chalkline:<name>"), so nothing from one person shows up for the next person who signs in
 * on the same computer. When a guest signs in, their guest data is moved into the account
 * once and then removed (see guestData.js).
 */

const CHANGE = 'chalkline:store-change';

/**
 * The storage key for a piece of data, for a signed-in person or a guest.
 * @param {string} name  e.g. 'decks', 'activity', 'progress:<deck id>'
 * @param {string | null} userId
 */
export function scopedKey(name, userId) {
  return userId ? `chalkline:u:${userId}:${name}` : `chalkline:${name}`;
}

/** The signed-in person's id, null for guests, undefined while still checking. */
export function useScope() {
  const { status, user } = useAuth();
  if (status === 'loading') return undefined;
  return status === 'signedIn' ? user.id : null;
}

function subscribe(onChange) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(CHANGE));
}

/**
 * A JSON value in localStorage that re-renders when it changes (in this tab or another).
 * Returns undefined while rendering on the server, or while `key` is null (still loading).
 * @param {string | null} key
 * @param {any} fallback
 */
export function useStored(key, fallback) {
  const raw = useSyncExternalStore(
    subscribe,
    () => (key ? localStorage.getItem(key) : undefined),
    () => undefined,
  );
  const value = useMemo(() => {
    if (raw === undefined) return undefined;
    try {
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
    // fallback is a constant default; only the stored text matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);
  const set = useCallback((next) => key && writeJson(key, next), [key]);
  return [value, set];
}

/** useStored for the current person's own copy. Undefined until sign-in is known. */
export function useScopedStored(name, fallback) {
  const scope = useScope();
  return useStored(scope === undefined ? null : scopedKey(name, scope), fallback);
}

const EMPTY = [];

/**
 * Boards, decks or quizzes this person created or opened in this browser, newest first.
 * @param {'boards' | 'decks' | 'quizzes'} kind
 */
export function useMyItems(kind) {
  const scope = useScope();
  const key = scope === undefined ? null : scopedKey(kind, scope);
  const [items] = useStored(key, EMPTY);
  const remember = useCallback(
    (id, title) => {
      if (!key) return;
      const list = readJson(key, []);
      const old = list.find((d) => d.id === id);
      const rest = list.filter((d) => d.id !== id);
      // Boards have no title of their own: keep the one already known.
      const name = title === undefined ? (old?.title ?? '') : title;
      writeJson(key, [{ id, title: name, openedAt: Date.now() }, ...rest].slice(0, 100));
    },
    [key],
  );
  const forget = useCallback(
    (id) =>
      key &&
      writeJson(
        key,
        readJson(key, []).filter((d) => d.id !== id),
      ),
    [key],
  );
  return { items, remember, forget };
}

/** Decks this person created or opened in this browser, newest first. */
export function useMyDecks() {
  const { items, remember, forget } = useMyItems('decks');
  return { decks: items, remember, forget };
}

/** Results of quizzes taken in this browser, keyed by quiz id. */
export function useLocalResults() {
  return useScopedStored('quiz-results', EMPTY_RESULTS);
}
const EMPTY_RESULTS = {};
