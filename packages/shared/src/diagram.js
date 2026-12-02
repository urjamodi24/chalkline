/**
 * Diagram helpers that run after the event list has been folded into marks:
 * - mind map nodes are laid out as a tree growing to the right of their centre node,
 * - lines and arrows attached to shapes are redrawn to meet those shapes' edges.
 * Both are pure functions of the marks, so the live view and replay always agree.
 */
import { bounds } from './geometry.js';

/** @typedef {import('./events.js').DrawEvent} DrawEvent */

/** Shapes that a line or arrow can attach to. */
export const ATTACHABLE = new Set(['rect', 'ellipse', 'diamond', 'sticky', 'node', 'text']);

const H_GAP = 64; // between a node's right edge and its children's left edges
const V_GAP = 16; // between sibling branches

/**
 * Positions every mind map node. Centre nodes keep their own position; every other
 * node is placed to the right of its parent, with siblings stacked in creation order.
 * Nodes whose parent is gone (erased) are dropped, together with their branches.
 * @param {DrawEvent[]} marks
 * @returns {DrawEvent[]}
 */
export function layoutMindMaps(marks) {
  const nodes = new Map();
  for (const m of marks) if (m.tool === 'node') nodes.set(m.id, m);
  if (nodes.size === 0) return marks;

  /** @type {Map<string, DrawEvent[]>} */
  const children = new Map();
  for (const n of nodes.values()) {
    if (!n.parent) continue;
    if (!children.has(n.parent)) children.set(n.parent, []);
    children.get(n.parent).push(n);
  }
  for (const list of children.values()) {
    list.sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  }

  const placed = new Map();
  const heights = new Map();
  const heightOf = (n) => {
    if (heights.has(n.id)) return heights.get(n.id);
    const own = bounds(n).height;
    const kids = children.get(n.id) || [];
    const kidsHeight = kids.reduce((sum, k) => sum + heightOf(k), 0) + V_GAP * (kids.length - 1);
    const h = Math.max(own, kidsHeight);
    heights.set(n.id, h);
    return h;
  };
  const place = (n, cx, cy) => {
    const moved = { ...n, points: [[cx, cy]] };
    placed.set(n.id, moved);
    const kids = children.get(n.id) || [];
    if (!kids.length) return;
    const right = cx + bounds(moved).width / 2;
    const total = kids.reduce((sum, k) => sum + heightOf(k), 0) + V_GAP * (kids.length - 1);
    let top = cy - total / 2;
    for (const k of kids) {
      const h = heightOf(k);
      const half = bounds({ ...k, points: [[0, 0]] }).width / 2;
      place(k, right + H_GAP + half, top + h / 2);
      top += h + V_GAP;
    }
  };
  for (const n of nodes.values()) {
    if (!n.parent) place(n, n.points[0][0], n.points[0][1]);
  }

  return marks.flatMap((m) => {
    if (m.tool !== 'node') return [m];
    return placed.has(m.id) ? [placed.get(m.id)] : [];
  });
}

/** Where the line from a box's centre towards point p leaves the box, plus a small gap. */
export function edgePoint(box, p, gap = 6) {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = p[0] - cx;
  const dy = p[1] - cy;
  if (dx === 0 && dy === 0) return [cx, cy];
  const hw = box.width / 2 + gap;
  const hh = box.height / 2 + gap;
  const sx = dx === 0 ? Infinity : hw / Math.abs(dx);
  const sy = dy === 0 ? Infinity : hh / Math.abs(dy);
  const scale = Math.min(sx, sy);
  return [cx + dx * scale, cy + dy * scale];
}

const centre = (box) => [box.x + box.width / 2, box.y + box.height / 2];

/**
 * Redraws attached lines and arrows so each attached end meets its shape's edge,
 * aimed at the other end. An end whose shape was erased stays where it was drawn.
 * @param {DrawEvent[]} marks
 * @returns {DrawEvent[]}
 */
export function resolveConnectors(marks) {
  const byId = new Map(marks.map((m) => [m.id, m]));
  return marks.map((m) => {
    if ((m.tool !== 'arrow' && m.tool !== 'line') || (!m.from && !m.to)) return m;
    const fromBox = m.from && byId.has(m.from) ? bounds(byId.get(m.from)) : null;
    const toBox = m.to && byId.has(m.to) ? bounds(byId.get(m.to)) : null;
    if (!fromBox && !toBox) return m;
    const [a, b = a] = m.points;
    const start = fromBox ? edgePoint(fromBox, toBox ? centre(toBox) : b) : a;
    const end = toBox ? edgePoint(toBox, fromBox ? centre(fromBox) : a) : b;
    return { ...m, points: [start, end] };
  });
}

/**
 * Lays out mind maps, then attaches connectors.
 * @param {DrawEvent[]} marks
 */
export function arrange(marks) {
  return resolveConnectors(layoutMindMaps(marks));
}

/**
 * The topmost shape under a point that a line end can attach to, or null.
 * @param {DrawEvent[]} marks
 * @param {number[]} p
 */
export function attachTarget(marks, p) {
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i];
    if (!ATTACHABLE.has(m.tool)) continue;
    const box = bounds(m);
    const inside =
      p[0] >= box.x && p[0] <= box.x + box.width && p[1] >= box.y && p[1] <= box.y + box.height;
    if (inside) return m;
  }
  return null;
}
