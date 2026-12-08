'use client';

import { claimRoomStatus } from './syncApi';
import { joinRoom } from './rooms';

/**
 * At sign-in, saves the boards, decks and quizzes a guest used in this browser to their
 * new account, all at once (issue #4), instead of one by one as each is opened again.
 *
 * - Rooms this browser started are saved as the person's own. The sync server checks that,
 *   so nobody can take over someone else's board by having opened its link.
 * - Boards and decks someone else already saved, and which anyone with the link may open,
 *   are added to the person's list as joined, as opening them would. (Quizzes are not: a
 *   student's list should not fill with their tutor's quizzes.)
 * - Anything else stays listed "in this browser" and is tried again when opened.
 *
 * It runs in the background so sign-in is not held up; when it is done it sends
 * ROOMS_SAVED, and the lists reload.
 */

export const ROOMS_SAVED = 'chalkline:rooms-saved';
const AT_ONCE = 3;
/** The sync server allows 120 requests a minute from one address. */
const WAIT_WHEN_BUSY = 61_000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {string} userId
 * @param {{ kind: 'board' | 'deck' | 'quiz', id: string, title?: string }[]} rooms
 * @returns {Promise<{ saved: number, joined: number, left: number }>}
 */
export async function saveGuestRooms(userId, rooms) {
  const counts = { saved: 0, joined: 0, left: 0 };
  const queue = [...rooms];
  let busyUntil = 0;

  const one = async (room) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (Date.now() < busyUntil) await sleep(busyUntil - Date.now());
      const { status } = await claimRoomStatus(room.kind, room.id, room.title || '');
      if (status === 200) return counts.saved++;
      if (status === 409 && room.kind !== 'quiz') {
        // Saved by someone else: join it if it is open to anyone with the link.
        const { error } = await joinRoom(room.id, userId);
        return error ? counts.left++ : counts.joined++;
      }
      if (status === 429) {
        busyUntil = Date.now() + WAIT_WHEN_BUSY;
        continue;
      }
      return counts.left++;
    }
    counts.left++;
  };

  const worker = async () => {
    while (queue.length) await one(queue.shift());
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, worker));
  window.dispatchEvent(new CustomEvent(ROOMS_SAVED, { detail: counts }));
  return counts;
}
