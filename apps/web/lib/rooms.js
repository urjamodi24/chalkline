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

/** Boards or decks the signed-in person owns or has joined, most recently changed first. */
export async function listMyRooms(kind, userId) {
  const joined = await supabase.from('room_members').select('room_id').eq('user_id', userId);
  if (joined.error) return joined;
  const ids = joined.data.map((r) => r.room_id);
  let query = supabase.from('rooms').select(COLUMNS).eq('kind', kind);
  query = ids.length
    ? query.or(`owner_id.eq.${userId},id.in.(${ids.join(',')})`)
    : query.eq('owner_id', userId);
  return query.order('updated_at', { ascending: false });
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
