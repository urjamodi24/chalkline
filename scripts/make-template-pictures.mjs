/**
 * Draws the pictures used by the template gallery and writes them as data URLs to
 * apps/web/lib/gallery/pictures.js. Run with: node scripts/make-template-pictures.mjs
 *
 * The pictures are drawn here rather than downloaded so they are small, need no outside
 * site, and can be copied into a quiz or deck like any picture a guest adds (see
 * packages/shared/src/images.js). They have see-through backgrounds, so they suit any theme.
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const SS = 3; // samples per pixel side, for smooth edges

// ---------- a tiny PNG writer ----------
const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function png(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Renders a picture: `shade(x, y)` returns [r, g, b] or null (see-through) for a point.
 * Each pixel averages SS × SS samples.
 */
function draw(width, height, shade) {
  const rgba = Buffer.alloc(width * height * 4);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = shade(px + (sx + 0.5) / SS, py + (sy + 0.5) / SS);
          if (c) {
            r += c[0];
            g += c[1];
            b += c[2];
            a++;
          }
        }
      }
      const i = (py * width + px) * 4;
      if (a) {
        rgba[i] = Math.round(r / a);
        rgba[i + 1] = Math.round(g / a);
        rgba[i + 2] = Math.round(b / a);
        rgba[i + 3] = Math.round((255 * a) / (SS * SS));
      }
    }
  }
  return `data:image/png;base64,${png(width, height, rgba).toString('base64')}`;
}

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const INK = hex('#312E81');
const FILL = hex('#7C3AED');
const EMPTY = hex('#FFFFFF');
const DOT = hex('#F59E0B');

/** A circle cut into `of` equal slices, with `shaded` of them filled in, from 12 o'clock. */
function pie(shaded, of, size = 140) {
  const c = size / 2;
  const r = c - 4;
  return draw(size, size, (x, y) => {
    const dx = x - c;
    const dy = y - c;
    const d = Math.hypot(dx, dy);
    if (d > r) return null;
    if (d > r - 3) return INK;
    const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1; // 0 at the top, clockwise
    const slice = turn * of;
    const nearLine = Math.abs(slice - Math.round(slice)) * ((2 * Math.PI * d) / of) < 1.5;
    if (of > 1 && nearLine) return INK;
    return slice < shaded ? FILL : EMPTY;
  });
}

/** `rows` rows of `cols` dots: a picture of rows × cols. */
function dots(rows, cols, gap = 18) {
  const r = gap * 0.36;
  const pad = 6;
  return draw(cols * gap + pad * 2, rows * gap + pad * 2, (x, y) => {
    const col = Math.floor((x - pad) / gap);
    const row = Math.floor((y - pad) / gap);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return null;
    const cx = pad + (col + 0.5) * gap;
    const cy = pad + (row + 0.5) * gap;
    return Math.hypot(x - cx, y - cy) <= r ? DOT : null;
  });
}

const pictures = {
  pies: {
    '1/4': pie(1, 4),
    '1/2': pie(1, 2),
    '2/3': pie(2, 3),
    '3/4': pie(3, 4),
    '3/8': pie(3, 8),
  },
  dots: {},
};
for (const [a, b] of [
  [6, 6],
  [6, 7],
  [6, 8],
  [6, 9],
  [7, 7],
  [7, 8],
  [7, 9],
  [8, 8],
  [8, 9],
  [9, 9],
]) {
  pictures.dots[`${a}x${b}`] = dots(a, b);
}

const out = `// Made by scripts/make-template-pictures.mjs. Don't edit by hand: change the script and run it again.

/** Circles with part shaded, for fractions. Keys are the shaded fraction. */
export const PIES = ${JSON.stringify(pictures.pies, null, 2)};

/** Rows of dots, for times tables. "6x7" is 6 rows of 7. */
export const DOTS = ${JSON.stringify(pictures.dots, null, 2)};
`;
writeFileSync(new URL('../apps/web/lib/gallery/pictures.js', import.meta.url), out);
const total = JSON.stringify(pictures).length;
console.log(
  `Wrote ${Object.keys(pictures.pies).length + Object.keys(pictures.dots).length} pictures, ${Math.round(total / 1024)} KB in all.`,
);
