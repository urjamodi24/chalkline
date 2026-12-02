/**
 * Spaced repetition with the SM-2 algorithm (the one Anki and SuperMemo grew from).
 *
 * Each card has a small scheduling state. After every review the student grades
 * how well they remembered it, and `review` returns the new state:
 * - Again: forgotten. The card comes back in a minute, in the same session.
 * - Hard, Good, Easy: remembered. The gap before the next review grows,
 *   by more for easier cards, and the card's ease factor goes up or down.
 *
 * Everything here is pure (time is passed in), so it is easy to test and the
 * same code can run on the web app, the phone app and the server.
 */

export const DAY = 24 * 60 * 60 * 1000;
export const MINUTE = 60 * 1000;

/** The four buttons on the study screen, and the SM-2 quality score (0 to 5) each stands for. */
export const GRADES = /** @type {const} */ ({ again: 1, hard: 3, good: 4, easy: 5 });

/**
 * @typedef {object} CardState
 * @property {number} reps      reviews in a row remembered (0 for new or just forgotten)
 * @property {number} ease      how fast gaps grow; starts at 2.5, never below 1.3
 * @property {number} interval  current gap in days (0 while learning)
 * @property {number} due       when to show the card next, in ms since the epoch
 * @property {number} lapses    times the card was forgotten
 */

/** State for a card that has never been studied. It is due straight away. */
export function newCardState() {
  return { reps: 0, ease: 2.5, interval: 0, due: 0, lapses: 0 };
}

/**
 * SM-2's ease update for a quality score q (0 to 5).
 * @param {number} ease
 * @param {number} q
 */
export function nextEase(ease, q) {
  const next = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  return Math.max(1.3, Math.round(next * 100) / 100);
}

/**
 * Applies one review.
 * @param {CardState} state
 * @param {keyof typeof GRADES} grade
 * @param {number} now  ms since the epoch
 * @returns {CardState}
 */
export function review(state, grade, now) {
  const q = GRADES[grade];
  if (q === undefined) throw new Error(`unknown grade: ${grade}`);
  const ease = nextEase(state.ease, q);

  if (grade === 'again') {
    return { reps: 0, ease, interval: 0, due: now + MINUTE, lapses: state.lapses + 1 };
  }

  const reps = state.reps + 1;
  let interval;
  if (reps === 1) interval = { hard: 1, good: 1, easy: 4 }[grade];
  else if (reps === 2) interval = { hard: 3, good: 6, easy: 8 }[grade];
  else {
    const base = state.interval * ease;
    interval = { hard: state.interval * 1.2, good: base, easy: base * 1.3 }[grade];
  }
  interval = Math.max(1, Math.round(interval));
  return { reps, ease, interval, due: now + interval * DAY, lapses: state.lapses };
}

/**
 * Short label for when a card would come back after a grade, shown on its button.
 * @param {CardState} state
 * @param {keyof typeof GRADES} grade
 */
export function previewLabel(state, grade) {
  const next = review(state, grade, 0);
  if (next.interval === 0) return '1 min';
  if (next.interval < 30) return `${next.interval} d`;
  if (next.interval < 365) return `${Math.round(next.interval / 30)} mo`;
  return `${Math.round((next.interval / 365) * 10) / 10} y`;
}

/**
 * Cards to study now: everything due, overdue first, then up to `newLimit` new cards.
 * @param {{ id: string }[]} cards
 * @param {Record<string, CardState>} progress  state per card id; missing means new
 * @param {number} now
 * @param {number} [newLimit]
 * @returns {string[]} card ids in study order
 */
export function dueQueue(cards, progress, now, newLimit = 20) {
  const due = [];
  const fresh = [];
  for (const c of cards) {
    const s = progress[c.id];
    if (!s) fresh.push(c.id);
    else if (s.due <= now) due.push(c.id);
  }
  due.sort((a, b) => progress[a].due - progress[b].due);
  return [...due, ...fresh.slice(0, newLimit)];
}
