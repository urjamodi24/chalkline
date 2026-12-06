'use client';

import { supabase } from './supabase';
import { readJson, scopedKey, writeJson } from './localStore';

/**
 * Study journal entries. Private by default. A signed-in student can share an entry,
 * and then the owner of the deck, board or quiz it is about (the tutor) can read it;
 * row level security enforces that. Guests keep entries in this browser only.
 */

/** Guests' entries, kept in this browser until they sign in (then moved to the account). */
const LOCAL = scopedKey('journal', null);
const readLocal = () => readJson(LOCAL, []);

const fromRow = (r) => ({
  id: r.id,
  roomId: r.room_id,
  learned: r.learned,
  hard: r.hard,
  next: r.next_steps,
  confidence: r.confidence,
  shared: r.shared,
  createdAt: Date.parse(r.created_at),
  userId: r.user_id,
});

/**
 * @param {{ roomId: string | null, learned: string, hard: string, next: string, confidence: number, shared: boolean }} entry
 * @param {string | null} userId
 */
export async function addEntry(entry, userId) {
  if (userId && supabase) {
    const { error } = await supabase.from('journal_entries').insert({
      room_id: entry.roomId,
      learned: entry.learned,
      hard: entry.hard,
      next_steps: entry.next,
      confidence: entry.confidence,
      shared: entry.shared,
    });
    return error?.message ?? null;
  }
  const list = readLocal();
  list.unshift({ ...entry, shared: false, id: crypto.randomUUID(), createdAt: Date.now() });
  writeJson(LOCAL, list.slice(0, 200));
  return null;
}

/** Your own entries, newest first. */
export async function listMyEntries(userId) {
  if (userId && supabase) {
    const { data, error } = await supabase
      .from('journal_entries')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (!error) return data.map(fromRow);
    return [];
  }
  return readLocal();
}

/** Entries students shared with you about your decks, boards or quizzes. */
export async function listSharedWithMe(userId) {
  if (!userId || !supabase) return [];
  const { data, error } = await supabase
    .from('journal_entries')
    .select('*')
    .neq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return [];
  const entries = data.map(fromRow);
  const names = await namesFor(entries.map((e) => e.userId));
  return entries.map((e) => ({ ...e, author: names[e.userId] || 'A student' }));
}

export async function setShared(id, shared) {
  const { error } = await supabase.from('journal_entries').update({ shared }).eq('id', id);
  return error?.message ?? null;
}

/** Display names for user ids (profiles are readable by signed-in people). */
export async function namesFor(ids) {
  const unique = [...new Set(ids)].filter(Boolean);
  if (!unique.length || !supabase) return {};
  const { data } = await supabase.from('profiles').select('id, display_name').in('id', unique);
  return Object.fromEntries((data || []).map((p) => [p.id, p.display_name]));
}

/**
 * Homework and live results from students on quizzes you own: from accounts and from
 * guests who gave their name (migration 0006). Row level security limits it to your quizzes.
 */
export async function listStudentResults(userId) {
  if (!userId || !supabase) return [];
  // '*' rather than a column list, so this still works before 0006 adds guest_name.
  // "neq" alone would drop guest rows, whose user_id is null.
  const { data, error } = await supabase
    .from('quiz_results')
    .select('*')
    .or(`user_id.is.null,user_id.neq.${userId}`)
    .order('submitted_at', { ascending: false })
    .limit(50);
  if (error) return [];
  const names = await namesFor(data.map((r) => r.user_id));
  return data.map((r) => ({
    quizId: r.quiz_id,
    title: r.quiz_title,
    score: Number(r.score),
    total: r.total,
    mode: r.mode,
    dueAt: r.due_at ? Date.parse(r.due_at) : null,
    submittedAt: Date.parse(r.submitted_at),
    author: r.user_id ? names[r.user_id] || 'A student' : r.guest_name || 'Guest',
  }));
}
