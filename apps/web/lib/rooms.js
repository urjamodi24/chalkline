'use client';

import { supabase } from './supabase';
import { claimRoom } from './syncApi';

/**
 * Saved boards and decks ("rooms") in Supabase. Row level security decides what
 * each call may see or change, so these functions stay simple.
 * Every function returns { data, error } like supabase-js does.
 */

// '*' rather than a column list, so pages still work before migration 0004 adds link_access.
const COLUMNS = '*';

/**
 * Saves a board, deck or quiz to the signed-in person's account. Goes through the sync
 * server, which checks this browser started the room, so nobody can take over someone
 * else's board by saving its link.
 * @returns {Promise<{ error: { message: string } | null }>}
 */
export async function createRoom(kind, id, title = '') {
  const message = await claimRoom(kind, id, title);
  return { error: message ? { message } : null };
}

/** Escapes % and _ so a search for "50%" finds "50%", not everything. */
const likeText = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * One page of the boards, decks or quizzes the signed-in person owns or has joined, most
 * recently changed first, optionally only those whose title contains `search`.
 * @returns {Promise<{ data: object[] | null, error: object | null, total: number | null, more: boolean }>}
 */
export async function listMyRooms(kind, userId, { offset = 0, limit = 20, search = '' } = {}) {
  const joined = await supabase.from('room_members').select('room_id').eq('user_id', userId);
  if (joined.error) return { data: null, error: joined.error, total: null, more: false };
  const ids = joined.data.map((r) => r.room_id);
  let query = supabase.from('rooms').select(COLUMNS, { count: 'exact' }).eq('kind', kind);
  query = ids.length
    ? query.or(`owner_id.eq.${userId},id.in.(${ids.join(',')})`)
    : query.eq('owner_id', userId);
  if (search.trim()) query = query.ilike('title', `%${likeText(search.trim())}%`);
  const { data, error, count } = await query
    .order('updated_at', { ascending: false })
    .order('id')
    .range(offset, offset + limit - 1);
  return {
    data,
    error,
    total: count ?? null,
    more: !error && count !== null && offset + (data?.length || 0) < count,
  };
}

/**
 * Which of these rooms are in the signed-in person's lists (owned or joined), so a room
 * opened in this browser is not listed twice.
 * @returns {Promise<Set<string>>}
 */
export async function savedRoomIds(ids, userId) {
  if (!ids.length || !userId) return new Set();
  const [owned, joined] = await Promise.all([
    supabase.from('rooms').select('id').in('id', ids).eq('owner_id', userId),
    supabase.from('room_members').select('room_id').in('room_id', ids).eq('user_id', userId),
  ]);
  return new Set([
    ...(owned.data || []).map((r) => r.id),
    ...(joined.data || []).map((r) => r.room_id),
  ]);
}

/** The room, if this person may see it. */
export async function getRoom(id) {
  return supabase.from('rooms').select(COLUMNS).eq('id', id).maybeSingle();
}

/** 'link', 'private', or null when the room is not saved to anyone's account. */
export async function roomVisibility(id) {
  return supabase.rpc('room_visibility', { room: id });
}

/** Adds an open room to the signed-in person's list. Does nothing if already there. */
export async function joinRoom(id, userId) {
  return supabase
    .from('room_members')
    .upsert(
      { room_id: id, user_id: userId },
      { onConflict: 'room_id,user_id', ignoreDuplicates: true },
    );
}

export async function updateRoom(id, fields) {
  return supabase
    .from('rooms')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id);
}

export async function deleteRoom(id) {
  return supabase.from('rooms').delete().eq('id', id);
}

/** Removes a room you joined (not own) from your list. */
export async function leaveRoom(id, userId) {
  return supabase.from('room_members').delete().eq('room_id', id).eq('user_id', userId);
}
