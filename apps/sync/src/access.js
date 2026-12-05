/**
 * Who may open a room, and whether they may change it. Pure, so it is easy to test.
 *
 * Room names: boards use their id, decks and quizzes are "deck-<id>" and "quiz-<id>".
 * `room` is the saved row from the rooms table (null when nobody saved it to an account).
 * The creator is whoever holds the room's key: the browser that opened the room first
 * (see keys.js). Saving a room to an account requires that key, so nobody can take over
 * a board someone else started.
 *
 * Rules:
 * - Quizzes hold the answers, so only the owner and the creator may open the quiz document.
 *   Students take quizzes through the quiz API and live quizzes, which never send answers.
 *   Old quizzes made before keys existed (no key, not saved) stay open.
 * - Boards and decks:
 *   - private: only the owner, members and the creator;
 *   - open to anyone with the link: everyone may open them; when the owner chose
 *     "people with the link can view", only the owner and the creator may change them;
 *   - not saved: everyone may open and change them.
 */

/** @param {string} name sync room name */
export function roomKind(name) {
  if (name.startsWith('quiz-')) return 'quiz';
  if (name.startsWith('deck-')) return 'deck';
  return 'board';
}

/** Sync room name to rooms.id. */
export function roomIdFor(name) {
  return name.replace(/^(deck|quiz)-/, '');
}

/**
 * @param {object} p
 * @param {string} p.kind  'board' | 'deck' | 'quiz'
 * @param {{ owner_id: string, visibility: string, link_access?: string } | null} p.room
 * @param {boolean} p.hasKey  the room has a creator key
 * @param {boolean} p.isCreator  this connection holds that key
 * @param {string | null} p.userId  signed-in user, if any
 * @param {boolean} [p.isMember]
 * @returns {{ allowed: boolean, readOnly: boolean }}
 */
export function decideAccess({ kind, room, hasKey, isCreator, userId, isMember = false }) {
  const isOwner = Boolean(room && userId && room.owner_id === userId);
  const editor = isOwner || isCreator;
  const deny = { allowed: false, readOnly: true };

  if (kind === 'quiz') {
    if (editor) return { allowed: true, readOnly: false };
    if (!room && !hasKey) return { allowed: true, readOnly: false }; // old open quiz
    return deny;
  }
  if (!room) return { allowed: true, readOnly: false };
  if (room.visibility === 'private') {
    return editor || isMember ? { allowed: true, readOnly: false } : deny;
  }
  return { allowed: true, readOnly: room.link_access === 'view' && !editor };
}
