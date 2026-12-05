'use client';

import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'chalkline:toolbar';
const CHANGE = 'chalkline:toolbar-change';
/** Matches the automatic rule for the `rail:` variant in globals.css. */
const WIDE = '(min-width: 768px) and (min-height: 700px)';

function subscribe(onChange) {
  const media = window.matchMedia(WIDE);
  media.addEventListener('change', onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    media.removeEventListener('change', onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

function current() {
  const chosen = document.documentElement.dataset.toolbar;
  if (chosen === 'bottom') return 'bottom';
  if (chosen === 'side') return window.matchMedia('(min-width: 768px)').matches ? 'side' : 'bottom';
  return window.matchMedia(WIDE).matches ? 'side' : 'bottom';
}

/**
 * Where the board's toolbar is ('side' or 'bottom') and a function to move it.
 * The choice is kept in this browser; until someone chooses, wide-and-tall screens get the side.
 * @returns {['side' | 'bottom', (place: 'side' | 'bottom') => void]}
 */
export function useToolbarPlace() {
  const place = useSyncExternalStore(subscribe, current, () => 'bottom');
  const setPlace = useCallback((next) => {
    document.documentElement.dataset.toolbar = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // Private mode: it still moves for this visit.
    }
    window.dispatchEvent(new Event(CHANGE));
  }, []);
  return [place, setPlace];
}
