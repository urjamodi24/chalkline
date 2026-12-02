/**
 * Hit testing for the eraser: is a point close to a mark?
 */

/** @typedef {import('./events.js').DrawEvent} DrawEvent */

/**
 * Distance from point p to the segment a-b.
 * @param {number[]} p
 * @param {number[]} a
 * @param {number[]} b
 */
export function distanceToSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Sticky notes are squares of this size, in board units. */
export const STICKY_SIZE = 180;

/**
 * Size of a mind map node. Its point is its centre; its width grows with the text.
 * @param {DrawEvent} s
 */
export function nodeSize(s) {
  const root = !s.parent;
  const font = root ? 18 : 15;
  const lines = (s.text || '').split('\n');
  const longest = Math.max(4, ...lines.map((l) => l.length));
  return {
    width: Math.round(Math.min(360, Math.max(root ? 140 : 96, longest * font * 0.58 + 40))),
    height: Math.round(lines.length * font * 1.3 + (root ? 26 : 20)),
    font,
  };
}

/** Font size in pixels for a text mark with the given width setting. */
export function textSize(width) {
  return 12 + width * 3;
}

/**
 * Rough size of a text mark, matching how the canvas draws text.
 * @param {DrawEvent} stroke
 */
export function textBox(stroke) {
  const size = textSize(stroke.width);
  const lines = (stroke.text || '').split('\n');
  const longest = Math.max(1, ...lines.map((l) => l.length));
  return { width: longest * size * 0.6, height: lines.length * size * 1.25 };
}

/**
 * The outline of a mark as a polyline, used for hit testing.
 * @param {DrawEvent} s
 * @returns {number[][]}
 */
export function outline(s) {
  const [a, b = a] = s.points;
  switch (s.tool) {
    case 'pen':
      return s.points;
    case 'line':
    case 'arrow':
      return [a, b];
    case 'rect':
      return [a, [b[0], a[1]], b, [a[0], b[1]], a];
    case 'diamond': {
      const cx = (a[0] + b[0]) / 2;
      const cy = (a[1] + b[1]) / 2;
      return [
        [cx, a[1]],
        [b[0], cy],
        [cx, b[1]],
        [a[0], cy],
        [cx, a[1]],
      ];
    }
    case 'ellipse': {
      const cx = (a[0] + b[0]) / 2;
      const cy = (a[1] + b[1]) / 2;
      const rx = Math.abs(b[0] - a[0]) / 2;
      const ry = Math.abs(b[1] - a[1]) / 2;
      const pts = [];
      for (let i = 0; i <= 32; i++) {
        const angle = (i / 32) * Math.PI * 2;
        pts.push([cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)]);
      }
      return pts;
    }
    default:
      return [a];
  }
}

/**
 * True when point p is within `radius` of the mark.
 * Text counts as hit anywhere inside its box.
 * @param {DrawEvent} s
 * @param {number[]} p
 * @param {number} radius
 */
export function hitTest(s, p, radius) {
  if (s.tool === 'text' || s.tool === 'sticky' || s.tool === 'node') {
    const box = bounds(s);
    return (
      p[0] >= box.x - radius &&
      p[0] <= box.x + box.width + radius &&
      p[1] >= box.y - radius &&
      p[1] <= box.y + box.height + radius
    );
  }
  const pts = outline(s);
  const reach = radius + s.width / 2;
  if (pts.length === 1) return Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) <= reach;
  for (let i = 1; i < pts.length; i++) {
    if (distanceToSegment(p, pts[i - 1], pts[i]) <= reach) return true;
  }
  return false;
}

/**
 * The box around a mark, in board coordinates.
 * @param {DrawEvent} s
 * @returns {{ x: number, y: number, width: number, height: number }}
 */
export function bounds(s) {
  const [x, y] = s.points[0];
  if (s.tool === 'text') return { x, y, ...textBox(s) };
  if (s.tool === 'sticky') return { x, y, width: STICKY_SIZE, height: STICKY_SIZE };
  if (s.tool === 'node') {
    const { width, height } = nodeSize(s);
    return { x: x - width / 2, y: y - height / 2, width, height };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [px, py] of s.points) {
    minX = Math.min(minX, px);
    minY = Math.min(minY, py);
    maxX = Math.max(maxX, px);
    maxY = Math.max(maxY, py);
  }
  const pad = s.width / 2;
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}
