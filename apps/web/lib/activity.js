'use client';

import { useCallback, useEffect } from 'react';
import { localDay } from '@chalkline/shared';
import { supabase } from './supabase';
import { updateProfile, useAuth } from './auth';
import { readJson, scopedKey, useScope, useScopedStored, writeJson } from './localStore';

/**
 * Study activity per day (cards reviewed and seconds spent), the daily goal, and the
 * time zone that decides where one day ends. Kept in this browser for guests; for
 * signed-in people the account (daily_activity) is the real copy and this browser keeps
 * a cache of it.
 *
 * Reviews are added on the server (log_activity), never written as totals, so studying on
 * a laptop and a phone on the same day counts both.
 */

const NO_ACTIVITY = {};
const DEFAULT_GOAL = { goal: 20, unit: 'cards' };

export function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** The time zone days are counted in: the account's, or this browser's. */
export function useTimeZone() {
  const { profile } = useAuth();
  return profile?.time_zone && profile.time_zone !== 'UTC' ? profile.time_zone : browserTimeZone();
}

/**
 * Adds reviews to a day on the account. Falls back to read-then-write before migration 0004
 * adds log_activity.
 * @returns {Promise<string | null>} an error message, or null
 */
export async function addActivity(userId, day, cards, seconds) {
  if (!supabase || !userId) return null;
  const { error } = await supabase.rpc('log_activity', {
    p_day: day,
    p_cards: cards,
    p_seconds: Math.round(seconds),
  });
  if (!error) return null;
  if (error.code !== 'PGRST202' && error.code !== '42883') return error.message;
  const { data } = await supabase
    .from('daily_activity')
    .select('cards, seconds')
    .eq('user_id', userId)
    .eq('day', day)
    .maybeSingle();
  const { error: upsertError } = await supabase.from('daily_activity').upsert({
    user_id: userId,
    day,
    cards: (data?.cards || 0) + cards,
    seconds: (data?.seconds || 0) + Math.round(seconds),
  });
  return upsertError?.message ?? null;
}

/** Daily activity, keyed by 'YYYY-MM-DD', plus a function to log a review. */
export function useActivity() {
  const [activity] = useScopedStored('activity', NO_ACTIVITY);
  const scope = useScope();
  const { profile } = useAuth();
  const userId = scope || null;
  const timeZone = useTimeZone();

  // Remember the browser's time zone on the account, so every device counts days the same way.
  useEffect(() => {
    if (!userId || !profile || !('time_zone' in profile)) return;
    const tz = browserTimeZone();
    if (profile.time_zone !== tz) updateProfile({ time_zone: tz });
  }, [userId, profile]);

  // Refresh the cache from the account, which has every device's reviews.
  useEffect(() => {
    if (!userId || !supabase) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from('daily_activity')
        .select('day, cards, seconds')
        .order('day', { ascending: false })
        .limit(400);
      if (cancelled || error) return;
      const key = scopedKey('activity', userId);
      const local = readJson(key, {});
      const merged = { ...local };
      // Keep the larger number per day: the cache may hold a review the server has not
      // confirmed yet.
      for (const row of data) {
        const l = local[row.day] || {};
        merged[row.day] = {
          cards: Math.max(l.cards || 0, row.cards),
          seconds: Math.max(l.seconds || 0, row.seconds),
        };
      }
      writeJson(key, merged);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  /** Logs reviewed cards and time spent, on today's date in the student's time zone. */
  const record = useCallback(
    (cards, seconds) => {
      if (scope === undefined) return;
      const day = localDay(Date.now(), timeZone);
      const key = scopedKey('activity', scope);
      const all = readJson(key, {});
      const today = all[day] || { cards: 0, seconds: 0 };
      writeJson(key, {
        ...all,
        [day]: { cards: today.cards + cards, seconds: today.seconds + Math.round(seconds) },
      });
      if (scope) {
        addActivity(scope, day, cards, seconds).then(
          (err) => err && console.warn('Could not save activity', err),
        );
      }
    },
    [timeZone, scope],
  );

  return { activity, record, timeZone };
}

/** The daily goal: { goal, unit }, from the account or this browser. */
export function useGoal() {
  const [local, setLocal] = useScopedStored('goal', DEFAULT_GOAL);
  const { status, profile } = useAuth();
  const fromAccount = status === 'signedIn' && profile && 'daily_goal' in profile;
  const goal = fromAccount
    ? { goal: profile.daily_goal, unit: profile.goal_unit }
    : local || DEFAULT_GOAL;
  const setGoal = useCallback(
    (next) => {
      setLocal(next);
      if (fromAccount) updateProfile({ daily_goal: next.goal, goal_unit: next.unit });
    },
    [fromAccount, setLocal],
  );
  return [goal, setGoal];
}
