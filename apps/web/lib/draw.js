import { getStroke } from 'perfect-freehand';
import { STICKY_SIZE, bounds, nodeSize, textSize } from '@chalkline/shared';

/** @typedef {import('@chalkline/shared').DrawEvent} DrawEvent */

/** Finished strokes rarely change, so their shapes are built once and reused. */
const pathCache = new Map();

/**
 * Turns perfect-freehand's outline points into a smooth closed path.
 * @param {number[][]} pts
 */
function outlineToPath(pts) {
  const path = new Path2D();
  if (pts.length < 2) return path;
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  path.closePath();
  return path;
}

/**
 * @param {DrawEvent} s
 * @param {boolean} complete  false while the stroke is still being drawn
 */
function penPath(s, complete) {
  // Moving or resizing a stroke changes its first point or width, so both are in the key.
  const [x, y] = s.points[0];
  const key = `${s.id}:${s.points.length}:${x}:${y}:${s.width}`;
  if (complete && pathCache.has(key)) return pathCache.get(key);
  const outline = getStroke(s.points, {
    size: s.width * 2,
    thinning: 0.5,
    smoothing: 0.5,
    streamline: 0.4,
    simulatePressure: s.points.every((p) => p[2] === undefined || p[2] === 0.5),
    last: complete,
  });
  const path = outlineToPath(outline);
  if (complete) {
    if (pathCache.size > 5000) pathCache.clear();
    pathCache.set(key, path);
  }
  return path;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number[]} from
 * @param {number[]} to
 * @param {number} width
 */
function arrowHead(ctx, from, to, width) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const size = 8 + width * 2;
  ctx.beginPath();
  ctx.moveTo(to[0], to[1]);
  ctx.lineTo(
    to[0] - size * Math.cos(angle - Math.PI / 7),
    to[1] - size * Math.sin(angle - Math.PI / 7),
  );
  ctx.moveTo(to[0], to[1]);
  ctx.lineTo(
    to[0] - size * Math.cos(angle + Math.PI / 7),
    to[1] - size * Math.sin(angle + Math.PI / 7),
  );
  ctx.stroke();
}

/** Pale paper colour for a sticky note, mixed from its ink colour. */
function stickyFill(color) {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) return '#fff7cc';
  const n = parseInt(m[1], 16);
  const paper = [255, 253, 245];
  const mix = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c, i) =>
    Math.round(c * 0.22 + paper[i] * 0.78),
  );
  return `rgb(${mix.join(',')})`;
}

/**
 * Wraps text to fit a width, breaking on spaces.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 */
function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const attempt = line ? `${line} ${word}` : word;
      if (ctx.measureText(attempt).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = attempt;
      }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * Draws one mark, in board coordinates.
 * @param {CanvasRenderingContext2D} ctx
 * @param {DrawEvent} s
 * @param {{ complete?: boolean, alpha?: number }} [opts]
 */
export function drawMark(ctx, s, { complete = true, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha * (s.opacity ?? 1);
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const [a, b = a] = s.points;

  switch (s.tool) {
    case 'pen':
      ctx.fill(penPath(s, complete));
      break;
    case 'rect':
      ctx.strokeRect(
        Math.min(a[0], b[0]),
        Math.min(a[1], b[1]),
        Math.abs(b[0] - a[0]),
        Math.abs(b[1] - a[1]),
      );
      break;
    case 'diamond': {
      const cx = (a[0] + b[0]) / 2;
      const cy = (a[1] + b[1]) / 2;
      ctx.beginPath();
      ctx.moveTo(cx, a[1]);
      ctx.lineTo(b[0], cy);
      ctx.lineTo(cx, b[1]);
      ctx.lineTo(a[0], cy);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'ellipse':
      ctx.beginPath();
      ctx.ellipse(
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        Math.abs(b[0] - a[0]) / 2,
        Math.abs(b[1] - a[1]) / 2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      break;
    case 'line':
    case 'arrow':
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
      if (s.tool === 'arrow') arrowHead(ctx, a, b, s.width);
      break;
    case 'text': {
      const size = textSize(s.width);
      ctx.font = `${size}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      (s.text || '')
        .split('\n')
        .forEach((line, i) => ctx.fillText(line, a[0], a[1] + i * size * 1.25));
      break;
    }
    case 'sticky': {
      const [x, y] = a;
      ctx.shadowColor = 'rgba(28, 25, 23, 0.12)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = stickyFill(s.color);
      ctx.beginPath();
      ctx.roundRect(x, y, STICKY_SIZE, STICKY_SIZE, 6);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = s.color;
      ctx.fillRect(x, y, STICKY_SIZE, 6);
      ctx.fillStyle = '#292524';
      ctx.font = '16px ui-sans-serif, system-ui, sans-serif';
      ctx.textBaseline = 'top';
      wrapLines(ctx, s.text || '', STICKY_SIZE - 28)
        .slice(0, 8)
        .forEach((line, i) => ctx.fillText(line, x + 14, y + 22 + i * 20));
      break;
    }
    case 'node': {
      const box = bounds(s);
      const { font } = nodeSize(s);
      const root = !s.parent;
      ctx.shadowColor = 'rgba(28, 25, 23, 0.10)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = root ? s.color : '#ffffff';
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.width, box.height, root ? 14 : box.height / 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      if (!root) {
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = root ? '#ffffff' : '#292524';
      ctx.font = `${root ? 600 : 500} ${font}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = (s.text || '').split('\n');
      const top = box.y + box.height / 2 - ((lines.length - 1) * font * 1.3) / 2;
      lines.forEach((line, i) => ctx.fillText(line, box.x + box.width / 2, top + i * font * 1.3));
      break;
    }
  }
  // Rectangles, ellipses and diamonds can carry a label in the middle.
  if (s.text && (s.tool === 'rect' || s.tool === 'ellipse' || s.tool === 'diamond')) {
    const box = bounds(s);
    ctx.fillStyle = '#292524';
    ctx.font = '500 16px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, s.text, Math.max(40, box.width - 24));
    const top = box.y + box.height / 2 - ((lines.length - 1) * 20) / 2;
    lines.forEach((line, i) => ctx.fillText(line, box.x + box.width / 2, top + i * 20));
  }
  ctx.restore();
}

/**
 * Curved branches between mind map nodes, drawn underneath the nodes.
 * @param {CanvasRenderingContext2D} ctx
 * @param {DrawEvent[]} marks  already laid out
 */
export function drawMindMapEdges(ctx, marks) {
  const nodes = new Map();
  for (const m of marks) if (m.tool === 'node') nodes.set(m.id, m);
  ctx.save();
  ctx.lineCap = 'round';
  for (const n of nodes.values()) {
    const parent = n.parent && nodes.get(n.parent);
    if (!parent) continue;
    const from = bounds(parent);
    const to = bounds(n);
    const x1 = from.x + from.width;
    const y1 = from.y + from.height / 2;
    const x2 = to.x;
    const y2 = to.y + to.height / 2;
    const mid = (x1 + x2) / 2;
    ctx.globalAlpha = n.opacity ?? 1;
    ctx.strokeStyle = n.color;
    ctx.lineWidth = parent.parent ? 2 : 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(mid, y1, mid, y2, x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dashed box around the selected mark, or around every mark of a selected group.
 * @param {CanvasRenderingContext2D} ctx
 * @param {DrawEvent | DrawEvent[]} s
 * @param {number} zoom
 */
export function drawSelection(ctx, s, zoom) {
  // One mark, or a group: one box around all of them.
  const boxes = (Array.isArray(s) ? s : [s]).map(bounds);
  const x1 = Math.min(...boxes.map((b) => b.x));
  const y1 = Math.min(...boxes.map((b) => b.y));
  const x2 = Math.max(...boxes.map((b) => b.x + b.width));
  const y2 = Math.max(...boxes.map((b) => b.y + b.height));
  const box = { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
  const pad = 6 / zoom;
  ctx.save();
  ctx.strokeStyle = '#4f46e5';
  ctx.lineWidth = 1.5 / zoom;
  ctx.setLineDash([5 / zoom, 4 / zoom]);
  ctx.strokeRect(box.x - pad, box.y - pad, box.width + pad * 2, box.height + pad * 2);
  ctx.restore();
}

/**
 * A fading red trail for the laser pointer. Points are [x, y, time].
 * @param {CanvasRenderingContext2D} ctx
 * @param {number[][]} trail
 * @param {number} now
 * @param {number} zoom
 * @param {string} [color]
 */
export function drawLaser(ctx, trail, now, zoom, color = '#ef4444') {
  if (!trail?.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  for (let i = 1; i < trail.length; i++) {
    const age = now - trail[i][2];
    const life = Math.max(0, 1 - age / LASER_LIFE);
    if (life === 0) continue;
    ctx.globalAlpha = life;
    ctx.lineWidth = (2 + 4 * life) / zoom;
    ctx.beginPath();
    ctx.moveTo(trail[i - 1][0], trail[i - 1][1]);
    ctx.lineTo(trail[i][0], trail[i][1]);
    ctx.stroke();
  }
  ctx.restore();
}

/** How long a laser trail point stays visible, in ms. */
export const LASER_LIFE = 900;

/**
 * Fills the screen and draws a soft dot grid that moves with the board.
 * Called with the board transform already applied.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, width: number, height: number }} view  visible board area
 * @param {number} zoom
 */
export function drawBackground(ctx, view, zoom) {
  ctx.fillStyle = '#fbfaf7';
  ctx.fillRect(view.x, view.y, view.width, view.height);
  // Keep dots about 24 screen pixels apart; double the spacing when zoomed far out.
  let gap = 24;
  while (gap * zoom < 14) gap *= 2;
  const dot = 1.6 / zoom;
  ctx.fillStyle = '#d9d4c8';
  const startX = Math.floor(view.x / gap) * gap;
  const startY = Math.floor(view.y / gap) * gap;
  for (let x = startX; x < view.x + view.width; x += gap) {
    for (let y = startY; y < view.y + view.height; y += gap) {
      ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
    }
  }
}
