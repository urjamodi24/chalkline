'use client';

import { supabase } from './supabase';
import { readJson, scopedKey, writeJson } from './localStore';
import { addActivity } from './activity';
import { saveGuestRooms } from './saveGuestRooms';

/**
 * When someone signs in, whatever they did as a guest in this browser (study progress,
 * activity, goal, opened boards, decks and quizzes, quiz scores, journal entries) moves into their
 * account once, and the guest copy is removed. So it cannot also end up in the next
 * account that signs in on this computer.
 */

const GUEST_NAMES = ['boards', 'decks', 'quizzes', 'activity', 'goal', 'quiz-results', 'journal'];

/** Guest keys in this browser, e.g. 'chalkline:decks', 'chalkline:progress:<deck>'. */
function guestKeys() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith('chalkline:') || key.startsWith('chalkline:u:')) continue;
    const name = key.slice('chalkline:'.length);
    if (GUEST_NAMES.includes(name) || name.startsWith('progress:')) keys.push(key);
  }
  return keys;
}

const mergeLists = (a, b) => {
  const seen = new Set();
  return [...a, ...b]
    .sort((x, y) => (y.openedAt || 0) - (x.openedAt || 0))
    .filter((d) => d && !seen.has(d.id) && seen.add(d.id))
    .slice(0, 100);
};

/** Moves guest data into the account. Errors are logged; sign-in carries on regardless. */
export async function migrateGuestData(userId) {
  const keys = guestKeys();
  if (!keys.length) return;
  // The guest's boards, decks and quizzes, to save to the account afterwards.
  const rooms = [];
  for (const [name, kind] of [
    ['boards', 'board'],
    ['decks', 'deck'],
    ['quizzes', 'quiz'],
  ]) {
    const list = readJson(`chalkline:${name}`, []);
    if (Array.isArray(list)) {
      for (const d of list) if (d?.id) rooms.push({ kind, id: d.id, title: d.title || '' });
    }
  }
  for (const key of keys) {
    const name = key.slice('chalkline:'.length);
    const value = readJson(key, null);
    const target = scopedKey(name, userId);
    try {
      if (value === null) {
        // nothing to move
      } else if (name === 'boards' || name === 'decks' || name === 'quizzes') {
        writeJson(target, mergeLists(readJson(target, []), value));
      } else if (name.startsWith('progress:')) {
        // Newer state per card wins; the deck page uploads it to the account when opened.
        const mine = readJson(target, {});
        for (const [cardId, state] of Object.entries(value)) {
          if (!mine[cardId] || (state.savedAt || 0) > (mine[cardId].savedAt || 0)) {
            mine[cardId] = state;
          }
        }
        writeJson(target, mine);
      } else if (name === 'activity') {
        const mine = readJson(target, {});
        for (const [day, v] of Object.entries(value)) {
          if (!v?.cards && !v?.seconds) continue;
          const err = await addActivity(userId, day, v.cards || 0, v.seconds || 0);
          if (err) throw new Error(err);
          mine[day] = {
            cards: (mine[day]?.cards || 0) + (v.cards || 0),
            seconds: (mine[day]?.seconds || 0) + (v.seconds || 0),
          };
        }
        writeJson(target, mine);
      } else if (name === 'goal') {
        if (readJson(target, null) === null) writeJson(target, value);
      } else if (name === 'quiz-results') {
        const mine = readJson(target, {});
        for (const [quizId, list] of Object.entries(value)) {
          mine[quizId] = [...(mine[quizId] || []), ...list].slice(0, 20);
        }
        writeJson(target, mine);
      } else if (name === 'journal' && supabase && Array.isArray(value) && value.length) {
        const { error } = await supabase.from('journal_entries').insert(
          value.map((e) => ({
            room_id: e.roomId ?? null,
            learned: e.learned || '',
            hard: e.hard || '',
            next_steps: e.next || '',
            confidence: e.confidence || 3,
            shared: false,
            created_at: new Date(e.createdAt || Date.now()).toISOString(),
          })),
        );
        if (error) throw new Error(error.message);
      }
      localStorage.removeItem(key);
    } catch (err) {
      // Leave this piece as guest data and try again at the next sign-in.
      console.warn(`Could not move ${name} to your account`, err.message);
    }
  }
  // In the background, so sign-in is not held up by a long list.
  if (rooms.length) {
    saveGuestRooms(userId, rooms).catch((err) =>
      console.warn('Could not save your boards to your account', err),
    );
  }
}
