/**
 * Supabase pieces of the sync server: saving room documents, and deciding who may
 * open a private room. Uses the secret key, which skips row level security, so this
 * file must only ever run on the server.
 */
import { createClient } from '@supabase/supabase-js';

/** A Supabase client with the secret key, or null when it is not configured. */
export function adminClient(env = process.env) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/**
 * Same interface as the file store (load, scheduleSave, saveNow), backed by the
 * room_states table. Documents are stored base64 encoded.
 * @param {import('@supabase/supabase-js').SupabaseClient} db
 * @param {number} [delay] ms to wait after the last change before saving
 */
export function createSupabaseStore(db, delay = 1500) {
  const timers = new Map();
  return {
    async load(name) {
      const { data, error } = await db
        .from('room_states')
        .select('state')
        .eq('room_id', name)
        .maybeSingle();
      if (error) throw new Error(`load ${name}: ${error.message}`);
      return data ? new Uint8Array(Buffer.from(data.state, 'base64')) : null;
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
      await db
        .from('rooms')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', roomIdFor(name));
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
  };
}

/** Sync room name to rooms.id: boards use their id; decks and quizzes are "deck-<id>", "quiz-<id>". */
export function roomIdFor(name) {
  return name.replace(/^(deck|quiz)-/, '');
}

/**
 * Decides whether a connection may open a room.
 * - Rooms nobody saved, and rooms open to anyone with the link: everyone, guests too.
 * - Private rooms: only the owner and members, proven by a valid Supabase access token.
 * @param {import('@supabase/supabase-js').SupabaseClient} db
 * @param {string} name  sync room name
 * @param {string | null} token  the browser's Supabase access token, if signed in
 * @returns {Promise<{ allowed: boolean, userId: string | null }>}
 */
export async function checkAccess(db, name, token) {
  const id = roomIdFor(name);
  const { data: room, error } = await db
    .from('rooms')
    .select('owner_id, visibility')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`access ${name}: ${error.message}`);

  let userId = null;
  if (token) {
    const { data } = await db.auth.getUser(token);
    userId = data?.user?.id ?? null;
  }
  if (!room || room.visibility === 'link') return { allowed: true, userId };
  if (!userId) return { allowed: false, userId };
  if (room.owner_id === userId) return { allowed: true, userId };

  const { data: member } = await db
    .from('room_members')
    .select('user_id')
    .eq('room_id', id)
    .eq('user_id', userId)
    .maybeSingle();
  return { allowed: Boolean(member), userId };
}
