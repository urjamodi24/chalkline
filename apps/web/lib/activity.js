'use client';

import { useCallback, useEffect } from 'react';
import { localDay } from '@chalkline/shared';
import { supabase } from './supabase';
import { updateProfile, useAuth } from './auth';
import { useStored } from './localStore';

/**
 * Study activity per day (cards reviewed and seconds spent), the daily goal, and the
 * time zone that decides where one day ends. Kept in this browser for guests; for
 * signed-in people also in Supabase (daily_activity and profile columns).
 */

const ACTIVITY_KEY = 'chalkline:activity';
const GOAL_KEY = 'chalkline:goal';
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

/** Daily activity, keyed by 'YYYY-MM-DD', plus a function to log a review. */
export function useActivity() {
  const [activity, setActivity] = useStored(ACTIVITY_KEY, NO_ACTIVITY);
  const { status, user, profile } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const timeZone = useTimeZone();

  // Remember the browser's time zone on the account, so every device counts days the same way.
  useEffect(() => {
    if (!userId || !profile || !('time_zone' in profile)) return;
    const tz = browserTimeZone();
    if (profile.time_zone !== tz) updateProfile({ time_zone: tz });
  }, [userId, profile]);

  // Merge with the account's copy: for each day keep the larger numbers.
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
      const local = JSON.parse(localStorage.getItem(ACTIVITY_KEY) || '{}');
      const merged = { ...local };
      for (const row of data) {
        const l = local[row.day] || {};
        merged[row.day] = {
          cards: Math.max(l.cards || 0, row.cards),
          seconds: Math.max(l.seconds || 0, row.seconds),
        };
      }
      const upload = Object.entries(merged)
        .filter(([day, v]) => {
          const remote = data.find((r) => r.day === day);
          return !remote || remote.cards < v.cards || remote.seconds < v.seconds;
        })
        .map(([day, v]) => ({ user_id: userId, day, cards: v.cards, seconds: v.seconds }));
      if (upload.length) await supabase.from('daily_activity').upsert(upload);
      if (!cancelled) setActivity(merged);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, setActivity]);

  /** Logs reviewed cards and time spent, on today's date in the student's time zone. */
  const record = useCallback(
    (cards, seconds) => {
      const day = localDay(Date.now(), timeZone);
      const all = JSON.parse(localStorage.getItem(ACTIVITY_KEY) || '{}');
      const today = all[day] || { cards: 0, seconds: 0 };
      const next = {
        cards: today.cards + cards,
        seconds: today.seconds + Math.round(seconds),
      };
      setActivity({ ...all, [day]: next });
      if (userId && supabase) {
        supabase
          .from('daily_activity')
          .upsert({ user_id: userId, day, ...next })
          .then(({ error }) => error && console.warn('Could not save activity', error.message));
      }
    },
    [timeZone, userId, setActivity],
  );

  return { activity, record, timeZone };
}

/** The daily goal: { goal, unit }, from the account or this browser. */
export function useGoal() {
  const [local, setLocal] = useStored(GOAL_KEY, DEFAULT_GOAL);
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
