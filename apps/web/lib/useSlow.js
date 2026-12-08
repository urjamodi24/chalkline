'use client';

import { useEffect, useState } from 'react';

/**
 * True once `waiting` has stayed true for `ms`, so pages can say "cannot reach the server"
 * instead of showing "Connecting…" forever.
 */
export function useSlow(waiting, ms = 15_000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setSlow(true), ms);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [waiting, ms]);
  return waiting && slow;
}

export const SLOW_MESSAGE =
  'Still connecting… The Chalkline server may be waking up, which can take up to a minute. If it takes longer, check your connection.';
