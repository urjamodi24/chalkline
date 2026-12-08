'use client';

import { useSyncExternalStore } from 'react';
import { supabase } from './supabase';
import { migrateGuestData } from './guestData';
import { safeGuestAvatar } from './avatars';

/**
 * Who is signed in, shared by every component through one small store.
 *
 * status: 'loading' until Supabase has checked the saved session,
 *         'signedIn' or 'signedOut' after that,
 *         'disabled' when Supabase is not configured.
 */

const SERVER = { status: 'loading', session: null, user: null, profile: null };
let state = SERVER;
const listeners = new Set();
let started = false;

function set(next) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

async function loadProfile(user) {
  if (!user) return null;
  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  // A drawn avatar picked as a guest in this browser becomes the account's, if it has none.
  // ('avatar_url' in data: only once migration 0007 has added the column.)
  if (data && 'avatar_url' in data && !data.avatar_url) {
    let avatar = null;
    try {
      avatar = safeGuestAvatar(
        JSON.parse(localStorage.getItem('chalkline:user') || 'null')?.avatar,
      );
    } catch {}
    if (avatar) {
      const { data: updated } = await supabase
        .from('profiles')
        .update({ avatar_url: avatar })
        .eq('id', user.id)
        .select('*')
        .maybeSingle();
      if (updated) return updated;
    }
  }
  return data;
}

function start() {
  if (started) return;
  started = true;
  if (!supabase) {
    set({ status: 'disabled' });
    return;
  }
  let migratedFor = null;
  let migration = Promise.resolve();
  const apply = async (session) => {
    const user = session?.user ?? null;
    // Move guest data into the account before pages read the account's own copy.
    // Every caller waits for the same move, so nobody sees the account half-filled.
    if (user && migratedFor !== user.id) {
      migratedFor = user.id;
      set({ session });
      migration = migrateGuestData(user.id).catch((err) =>
        console.warn('Could not move guest data', err),
      );
    }
    if (!user) migratedFor = null;
    if (user) await migration;
    set({ session, user, status: user ? 'signedIn' : 'signedOut' });
    if (user && state.profile?.id !== user.id) set({ profile: await loadProfile(user) });
    if (!user) set({ profile: null });
  };
  supabase.auth.getSession().then(({ data }) => apply(data.session));
  supabase.auth.onAuthStateChange((_event, session) => {
    // Supabase asks us not to call it from inside this callback, so defer.
    setTimeout(() => apply(session), 0);
  });
}

function subscribe(listener) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAuth() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER,
  );
}

/** The current access token, for the sync server. */
export function accessToken() {
  return state.session?.access_token || null;
}

export async function signOut() {
  await supabase?.auth.signOut();
}

/** @param {{ display_name?: string, color?: string, avatar_url?: string | null }} fields */
export async function updateProfile(fields) {
  if (!state.user) return;
  const { data, error } = await supabase
    .from('profiles')
    .update(fields)
    .eq('id', state.user.id)
    .select('*')
    .maybeSingle();
  if (!error && data) set({ profile: data });
  return error;
}
