'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useAuth } from '@/lib/auth';
import { countNewShared } from '@/lib/tutors';

/**
 * How many journal entries students shared with this tutor since they last opened Progress.
 * One count for the whole page (header link and phone menu), checked again when the tab
 * comes back into view.
 */
let count = 0;
let checkedFor = null;
const listeners = new Set();
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

async function refresh(userId, since) {
  const key = `${userId}|${since}`;
  checkedFor = key;
  const n = await countNewShared(userId, since);
  if (checkedFor !== key) return;
  count = n;
  listeners.forEach((l) => l());
}

export function useNewShared() {
  const { status, user, profile } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  // Wait for the profile, which holds when they last looked.
  const since = profile ? profile.journal_seen_at || '' : null;
  useEffect(() => {
    if (!userId || since === null || !('journal_seen_at' in profile)) return;
    refresh(userId, since);
    const onVisible = () => document.visibilityState === 'visible' && refresh(userId, since);
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [userId, since, profile]);
  const n = useSyncExternalStore(
    subscribe,
    () => count,
    () => 0,
  );
  return userId ? n : 0;
}

/** A small count, e.g. on the Progress link. */
export default function NewSharedBadge({ dot = false }) {
  const n = useNewShared();
  if (!n) return null;
  if (dot) {
    return (
      <span
        className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-cream bg-coral"
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-coral px-1.5 text-[11px] font-semibold leading-5 text-ink"
      data-testid="new-shared-count"
      title={`${n} new journal ${n === 1 ? 'entry' : 'entries'} from your students`}
    >
      {n}
      <span className="sr-only"> new journal {n === 1 ? 'entry' : 'entries'}</span>
    </span>
  );
}
