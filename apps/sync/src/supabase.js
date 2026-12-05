/**
 * Supabase pieces of the sync server: saving room documents, looking up rooms and
 * people, and saving quiz results. Uses the secret key, which skips row level
 * security, so this file must only ever run on the server.
 */
import { createClient } from '@supabase/supabase-js';
import { roomIdFor } from './access.js';

export { roomIdFor };

/** A Supabase client with the secret key, or null when it is not configured. */
export function adminClient(env = process.env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Same interface as the file store, backed by the room_states table.
 * Documents are stored base64 encoded; a row with an empty state holds only the
 * creator's key hash, for a room nothing has been drawn in yet.
 * @param {import('@supabase/supabase-js').SupabaseClient} db
 * @param {number} [delay] ms to wait after the last change before saving
 */
export function createSupabaseStore(db, delay = 500) {
  const timers = new Map();
  // Until migration 0004 is run, room_states has no creator_key_hash column: rooms then
  // simply have no keys, and saving works the old way.
  let keysSupported = true;
  const missingColumn = (error) => {
    if (error && (error.code === '42703' || error.code === 'PGRST204')) {
      if (keysSupported)
        console.warn('Room keys are off: run supabase/migrations/0004 to turn them on.');
      keysSupported = false;
      return true;
    }
    return false;
  };
  return {
    get keysSupported() {
      return keysSupported;
    },

    async load(name) {
      const { data, error } = await db
        .from('room_states')
        .select('state')
        .eq('room_id', name)
        .maybeSingle();
      if (error) throw new Error(`load ${name}: ${error.message}`);
      return data?.state ? new Uint8Array(Buffer.from(data.state, 'base64')) : null;
    },

    async saveNow(name, state) {
      clearTimeout(timers.get(name));
      timers.delete(name);
      const { error } = await db.from('room_states').upsert({
        room_id: name,
        state: Buffer.from(state).toString('base64'),
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(`save ${name}: ${error.message}`);
      // Keep "My boards" sorted by when a board last changed. No row means an unsaved guest board.
      const { error: touchError } = await db
        .from('rooms')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', roomIdFor(name));
      if (touchError) console.error(`touch ${name}: ${touchError.message}`);
    },

    scheduleSave(name, getState) {
      clearTimeout(timers.get(name));
      timers.set(
        name,
        setTimeout(() => {
          this.saveNow(name, getState()).catch((err) => console.error(err.message));
        }, delay),
      );
    },

    async loadKeyHash(name) {
      if (!keysSupported) return null;
      const { data, error } = await db
        .from('room_states')
        .select('creator_key_hash')
        .eq('room_id', name)
        .maybeSingle();
      if (missingColumn(error)) return null;
      if (error) throw new Error(`key ${name}: ${error.message}`);
      return data?.creator_key_hash || null;
    },

    async setKeyHash(name, hash) {
      if (!keysSupported) return null;
      // Insert a row for a brand-new room, or fill in the hash on an older row without one.
      const { error: insertError } = await db
        .from('room_states')
        .upsert(
          { room_id: name, state: '', creator_key_hash: hash },
          { onConflict: 'room_id', ignoreDuplicates: true },
        );
      if (missingColumn(insertError)) return null;
      if (insertError) throw new Error(`key ${name}: ${insertError.message}`);
      const { error } = await db
        .from('room_states')
        .update({ creator_key_hash: hash })
        .eq('room_id', name)
        .is('creator_key_hash', null);
      if (error) throw new Error(`key ${name}: ${error.message}`);
      return (await this.loadKeyHash(name)) || hash;
    },
  };
}

/** The user id behind a Supabase access token, or null. */
export async function userFromToken(db, token) {
  if (!db || !token) return null;
  const { data } = await db.auth.getUser(token);
  return data?.user?.id ?? null;
}

/** The saved row for a sync room name, or null. */
export async function findRoom(db, name) {
  if (!db) return null;
  const { data, error } = await db
    .from('rooms')
    .select('*') // '*' so this still works before migration 0004 adds link_access
    .eq('id', roomIdFor(name))
    .maybeSingle();
  if (error) throw new Error(`room ${name}: ${error.message}`);
  return data;
}

/** Which of these users are members of the room. */
export async function membersOf(db, name, userIds) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!db || !ids.length) return new Set();
  const { data, error } = await db
    .from('room_members')
    .select('user_id')
    .eq('room_id', roomIdFor(name))
    .in('user_id', ids);
  if (error) throw new Error(`members ${name}: ${error.message}`);
  return new Set(data.map((m) => m.user_id));
}

/** Saves a room to someone's account. */
export async function insertRoom(db, { id, kind, ownerId, title }) {
  const { error } = await db
    .from('rooms')
    .insert({ id, kind, owner_id: ownerId, title: (title || '').slice(0, 120) });
  if (error) throw new Error(`claim ${id}: ${error.message}`);
}

/** Homework already handed in by this student for this quiz, if any. */
export async function homeworkResult(db, userId, quizId) {
  const { data, error } = await db
    .from('quiz_results')
    .select('score, total, responses, submitted_at')
    .eq('user_id', userId)
    .eq('quiz_id', quizId)
    .eq('mode', 'homework')
    .order('submitted_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`result ${quizId}: ${error.message}`);
  return data;
}

/**
 * Saves a marked result. Only the server writes results, so students cannot pick their own score.
 * @returns {Promise<string | null>} an error message, or null
 */
export async function insertResult(db, row) {
  const { error } = await db.from('quiz_results').insert(row);
  if (!error) return null;
  // 23505: the student already handed this homework in (unique index in migration 0004).
  return error.code === '23505' ? 'already-submitted' : error.message;
}
