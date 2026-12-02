'use client';

import { useSyncExternalStore } from 'react';

/** The current time in ms, refreshed every 30 seconds. 0 while rendering on the server. */
let current = 0;
const listeners = new Set();
let timer = null;

function subscribe(onChange) {
  listeners.add(onChange);
  if (!timer) {
    timer = setInterval(() => {
      current = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  if (!current) current = Date.now();
  return current;
}

export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
