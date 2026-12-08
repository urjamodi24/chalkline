'use client';

import { useEffect, useState } from 'react';
import { randomId } from '@chalkline/shared';
import { supabase } from './supabase';
import { namesFor } from './journal';

/**
 * Tutors and their students (migration 0008). A tutor has one invite link, /join/<code>; a
 * student who accepts it can share journal entries with that tutor from then on.
 *
 * Every function here copes with the migration not having been run yet: lists come back
 * with `available: false`, and the pages say tutor links are not switched on.
 */

export const inviteUrl = (code) =>
  `${typeof window !== 'undefined' ? window.location.origin : ''}/join/${code}`;

/** The tutor's invite code, made the first time it is asked for. */
export async function getMyInvite(userId) {
  if (!userId || !supabase) return { code: null, available: false };
  const { data, error } = await supabase
    .from('tutor_invites')
    .select('code')
    .eq('tutor_id', userId)
    .maybeSingle();
  if (error) return { code: null, available: false };
  if (data) return { code: data.code, available: true };
  const code = randomId(16);
  const { error: insertError } = await supabase.from('tutor_invites').insert({ code });
  if (insertError) return { code: null, available: false };
  return { code, available: true };
}

/** A new code: the old link stops working (students already linked stay linked). */
export async function renewInvite(userId) {
  const code = randomId(16);
  const { error } = await supabase
    .from('tutor_invites')
    .update({ code, created_at: new Date().toISOString() })
    .eq('tutor_id', userId);
  return error ? null : code;
}

async function linked(column, otherColumn, userId) {
  if (!userId || !supabase) return { list: [], available: false };
  const { data, error } = await supabase
    .from('tutor_students')
    .select('tutor_id, student_id, created_at')
    .eq(column, userId)
    .order('created_at', { ascending: true });
  if (error) return { list: [], available: false };
  const ids = data.map((r) => r[otherColumn]);
  const names = await namesFor(ids);
  return {
    list: ids.map((id) => ({ id, name: names[id] || 'Someone' })),
    available: true,
  };
}

/** The signed-in student's tutors: [{ id, name }]. */
export const listMyTutors = (userId) => linked('student_id', 'tutor_id', userId);
/** The signed-in tutor's students: [{ id, name }]. */
export const listMyStudents = (userId) => linked('tutor_id', 'student_id', userId);

/** Ends a tutor–student link (either side may). */
export async function unlink(tutorId, studentId) {
  const { error } = await supabase
    .from('tutor_students')
    .delete()
    .eq('tutor_id', tutorId)
    .eq('student_id', studentId);
  return error?.message ?? null;
}

/** Whose invite link this is: their name, or null when the link is not valid. */
export async function inviteName(code) {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('tutor_invite_name', { invite: code });
  return error ? null : data;
}

/** Becomes a student of the invite's tutor. Returns an error message, or null. */
export async function acceptInvite(code) {
  const { error } = await supabase.rpc('accept_tutor_invite', { invite: code });
  if (!error) return null;
  if (/own invite/i.test(error.message)) return 'This is your own invite link.';
  if (/not valid/i.test(error.message)) return 'This invite link is not valid any more.';
  return 'Could not add your tutor. Try again in a moment.';
}

/** Who made a deck, board or quiz saved to an account: { id, name } or null. */
export async function roomOwner(roomId) {
  if (!roomId || !supabase) return null;
  const { data } = await supabase.from('rooms').select('owner_id').eq('id', roomId).maybeSingle();
  if (!data?.owner_id) return null;
  const names = await namesFor([data.owner_id]);
  return { id: data.owner_id, name: names[data.owner_id] || 'the owner' };
}

/** Who made each of these decks, boards or quizzes: { roomId: { id, name } }. */
export async function roomOwners(roomIds) {
  const ids = [...new Set(roomIds)].filter(Boolean);
  if (!ids.length || !supabase) return {};
  const { data } = await supabase.from('rooms').select('id, owner_id').in('id', ids);
  const names = await namesFor((data || []).map((r) => r.owner_id));
  return Object.fromEntries(
    (data || []).map((r) => [r.id, { id: r.owner_id, name: names[r.owner_id] || 'the owner' }]),
  );
}

/** How many journal entries were shared with this tutor since they last looked. */
export async function countNewShared(userId, since) {
  if (!userId || !supabase) return 0;
  let query = supabase
    .from('journal_entries')
    .select('id', { count: 'exact', head: true })
    .eq('shared', true)
    .neq('user_id', userId);
  if (since) query = query.gt('created_at', since);
  const { count, error } = await query;
  return error ? 0 : count || 0;
}

/**
 * Who a student can share a journal entry with: their tutors, and whoever made the deck,
 * board or quiz it is about. Each target is { key, name, sharedWith, why }:
 * - sharedWith: the tutor's user id, or null for "the owner of the room" (migration 0003);
 * - why: 'tutor' or 'owner', for the label.
 * @param {string | null} userId  null for guests, who cannot share
 * @param {string | null} roomId
 */
export function useShareTargets(userId, roomId) {
  const [state, setState] = useState({ ready: false, targets: [], tutorsAvailable: false });
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    Promise.all([listMyTutors(userId), roomOwner(roomId)]).then(([tutors, owner]) => {
      if (cancelled) return;
      const targets = tutors.list.map((t) => ({
        key: `tutor:${t.id}`,
        name: t.name,
        sharedWith: t.id,
        why: 'tutor',
      }));
      if (owner && owner.id !== userId && !tutors.list.some((t) => t.id === owner.id)) {
        targets.push({ key: 'owner', name: owner.name, sharedWith: null, why: 'owner' });
      }
      setState({ ready: true, targets, tutorsAvailable: tutors.available });
    });
    return () => {
      cancelled = true;
    };
  }, [userId, roomId]);
  return userId ? state : { ready: true, targets: [], tutorsAvailable: false };
}
