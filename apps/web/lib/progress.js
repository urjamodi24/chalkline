'use client';

import { useCallback, useEffect } from 'react';
import { supabase } from './supabase';
import { readJson, scopedKey, useScope, useStored, writeJson } from './localStore';

const NO_PROGRESS = {};

/**
 * Your SM-2 state for each card in one deck, keyed by card id.
 *
 * The browser copy (localStorage, one per account and one for guests) is what the page
 * reads, so studying works offline and for guests. When you are signed in it is also kept in Supabase:
 * on open, newer rows from the account replace the browser copy and newer browser
 * entries are uploaded (that is how guest progress moves into a new account);
 * after each grade, the changed card is saved.
 *
 * Each saved state carries `savedAt` (ms) so the newer copy wins.
 * @param {string} deckId
 */
export function useProgress(deckId) {
  const scope = useScope();
  const key = scope === undefined ? null : scopedKey(`progress:${deckId}`, scope);
  const [progress] = useStored(key, NO_PROGRESS);
  const userId = scope || null;

  // Merge with the account's copy once per sign-in and deck.
  useEffect(() => {
    if (!userId || !supabase) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('card_progress')
        .select('card_id, state')
        .eq('deck_id', deckId);
      if (cancelled || error) return;
      const local = readJson(scopedKey(`progress:${deckId}`, userId), {});
      const merged = { ...local };
      const remote = new Map(data.map((r) => [r.card_id, r.state]));
      for (const [cardId, state] of remote) {
        if (!local[cardId] || (state.savedAt || 0) > (local[cardId].savedAt || 0)) {
          merged[cardId] = state;
        }
      }
      const upload = Object.entries(local)
        .filter(
          ([cardId, s]) =>
            !remote.has(cardId) || (s.savedAt || 0) > (remote.get(cardId).savedAt || 0),
        )
        .map(([cardId, state]) => ({ deck_id: deckId, card_id: cardId, state, user_id: userId }));
      if (upload.length) await supabase.from('card_progress').upsert(upload);
      if (!cancelled) writeJson(scopedKey(`progress:${deckId}`, userId), merged);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, deckId]);

  const setProgress = useCallback(
    (next) => {
      if (!key) return;
      const now = Date.now();
      const before = readJson(key, {});
      const stamped = {};
      const changed = [];
      for (const [cardId, s] of Object.entries(next)) {
        if (before[cardId] === undefined || JSON.stringify(before[cardId]) !== JSON.stringify(s)) {
          stamped[cardId] = { ...s, savedAt: now };
          changed.push(cardId);
        } else {
          stamped[cardId] = s;
        }
      }
      writeJson(key, stamped);
      if (userId && supabase && changed.length) {
        supabase
          .from('card_progress')
          .upsert(
            changed.map((cardId) => ({
              user_id: userId,
              deck_id: deckId,
              card_id: cardId,
              state: stamped[cardId],
              updated_at: new Date(now).toISOString(),
            })),
          )
          .then(({ error }) => error && console.warn('Could not save progress', error.message));
      }
    },
    [deckId, userId, key],
  );

  return [progress, setProgress];
}
