'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

/**
 * Small helpers for data kept in this browser until accounts arrive:
 * the list of decks you have opened, and your study progress per deck.
 * Phase 2A moves both into Supabase, behind the same functions.
 */

const CHANGE = 'chalkline:store-change';

function subscribe(onChange) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(CHANGE));
}

/**
 * A JSON value in localStorage that re-renders when it changes (in this tab or another).
 * Returns undefined while rendering on the server.
 * @param {string} key
 * @param {any} fallback
 */
export function useStored(key, fallback) {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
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
  const set = useCallback((next) => write(key, next), [key]);
  return [value, set];
}

const DECKS_KEY = 'chalkline:decks';
const EMPTY = [];

/** Decks this browser created or opened, newest first. */
export function useMyDecks() {
  const [decks, setDecks] = useStored(DECKS_KEY, EMPTY);
  const remember = useCallback((id, title) => {
    const list = JSON.parse(localStorage.getItem(DECKS_KEY) || '[]');
    const rest = list.filter((d) => d.id !== id);
    write(DECKS_KEY, [{ id, title, openedAt: Date.now() }, ...rest].slice(0, 100));
  }, []);
  const forget = useCallback(
    (id) => setDecks((decks || []).filter((d) => d.id !== id)),
    [decks, setDecks],
  );
  return { decks, remember, forget };
}
