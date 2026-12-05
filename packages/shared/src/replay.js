import { arrange } from './diagram.js';

/**
 * Replay turns the event list into the board as it looked at a given moment.
 * Everything here is pure, so it is easy to unit test.
 */

/** @typedef {import('./events.js').BoardEvent} BoardEvent */
/** @typedef {import('./events.js').DrawEvent} DrawEvent */

/**
 * Sorts events by time. Ties are broken by id so every client gets the same order.
 * @param {BoardEvent[]} events
 * @returns {BoardEvent[]}
 */
export function sortEvents(events) {
  return [...events].sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** @param {BoardEvent} e */
function endOf(e) {
  return e.ts + (e.duration || 0);
}

/**
 * Shrinks long idle gaps so a replay does not sit on an unchanged board.
 * A gap longer than `maxGap` ms between one event ending and the next starting
 * is cut down to `maxGap`. Returns new events with shifted timestamps; the
 * originals are not changed.
 * @param {BoardEvent[]} events
 * @param {number} [maxGap]
 * @returns {BoardEvent[]}
 */
export function compressGaps(events, maxGap = 1500) {
  const sorted = sortEvents(events);
  let shift = 0;
  let lastEnd = null;
  return sorted.map((e) => {
    if (lastEnd !== null) {
      const gap = e.ts - shift - lastEnd;
      if (gap > maxGap) shift += gap - maxGap;
    }
    const moved = { ...e, ts: e.ts - shift };
    lastEnd = Math.max(lastEnd ?? -Infinity, endOf(moved));
    return moved;
  });
}

/**
 * The first and last moment of a list of events.
 * @param {BoardEvent[]} events
 * @returns {{ start: number, end: number }}
 */
export function timelineBounds(events) {
  if (events.length === 0) return { start: 0, end: 0 };
  let start = Infinity;
  let end = -Infinity;
  for (const e of events) {
    start = Math.min(start, e.ts);
    end = Math.max(end, endOf(e));
  }
  return { start, end };
}

/**
 * The marks visible at time `t`, bottom layer first.
 * A pen stroke that was still being drawn at `t` is cut short to the points drawn so far.
 * Updates (move, colour, width, opacity, layer, text) apply in the order they happened.
 * @param {BoardEvent[]} events
 * @param {number} [t] defaults to the end of time, which gives the live board
 * @returns {DrawEvent[]}
 */
export function boardAt(events, t = Infinity) {
  /** @type {Map<string, DrawEvent>} */
  const visible = new Map();
  for (const e of sortEvents(events)) {
    if (e.ts > t) break;
    if (e.tool === 'eraser') {
      for (const id of e.targets) visible.delete(id);
      continue;
    }
    if (e.tool === 'update') {
      for (const id of e.targets) {
        const mark = visible.get(id);
        if (mark) visible.set(id, applyUpdate(mark, e.props));
      }
      continue;
    }
    visible.set(e.id, partialStroke(e, t));
  }
  // Stable sort: same layer keeps drawing order. Then lay out mind maps and connectors.
  return arrange([...visible.values()].sort((a, b) => (a.z ?? 0) - (b.z ?? 0)));
}

/**
 * Returns a copy of a mark with an update's props applied.
 * @param {DrawEvent} mark
 * @param {import('./events.js').UpdateEvent['props']} props
 * @returns {DrawEvent}
 */
export function applyUpdate(mark, props) {
  const { move, ...rest } = props;
  const next = { ...mark, ...rest };
  if (next.group === '') delete next.group;
  if (move) {
    const [dx, dy] = move;
    next.points = mark.points.map(([x, y, ...more]) => [x + dx, y + dy, ...more]);
  }
  return next;
}

/**
 * The highest and lowest layer numbers on a board, for "bring to front" and "send to back".
 * @param {DrawEvent[]} marks
 */
export function layerRange(marks) {
  let min = 0;
  let max = 0;
  for (const m of marks) {
    min = Math.min(min, m.z ?? 0);
    max = Math.max(max, m.z ?? 0);
  }
  return { min, max };
}

/**
 * @param {DrawEvent} e
 * @param {number} t
 * @returns {DrawEvent}
 */
function partialStroke(e, t) {
  const duration = e.duration || 0;
  if (duration === 0 || t >= e.ts + duration || e.tool !== 'pen') return e;
  const progress = Math.max(0, (t - e.ts) / duration);
  const count = Math.max(1, Math.ceil(e.points.length * progress));
  return { ...e, points: e.points.slice(0, count) };
}
