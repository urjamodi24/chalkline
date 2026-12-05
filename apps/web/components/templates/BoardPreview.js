'use client';

import { useEffect, useMemo, useRef } from 'react';
import { boardAt, bounds } from '@chalkline/shared';
import { drawBackground, drawMark, drawMindMapEdges } from '@/lib/draw';
import { buildTemplate } from '@/lib/templates';

const PAD = 40; // board units kept clear around the layout

/** The marks a board layout from lib/templates.js is made of, centred on 0,0. */
export function layoutMarks(layout) {
  return boardAt(buildTemplate(layout, [0, 0], 'template', 1));
}

/**
 * A still picture of a board layout, drawn with the board's own renderer and scaled to fit.
 * @param {object} p
 * @param {string} p.layout  a layout name from lib/templates.js
 * @param {string} p.label   what the picture shows, for screen readers
 * @param {string} [p.className]
 */
export default function BoardPreview({ layout, label, className = '' }) {
  const ref = useRef(null);
  const marks = useMemo(() => layoutMarks(layout), [layout]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !marks.length) return;
    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      let x1 = Infinity;
      let y1 = Infinity;
      let x2 = -Infinity;
      let y2 = -Infinity;
      for (const m of marks) {
        const b = bounds(m);
        x1 = Math.min(x1, b.x);
        y1 = Math.min(y1, b.y);
        x2 = Math.max(x2, b.x + b.width);
        y2 = Math.max(y2, b.y + b.height);
      }
      const zoom = Math.min(w / (x2 - x1 + 2 * PAD), h / (y2 - y1 + 2 * PAD), 1);
      const x = (x1 + x2) / 2 - w / 2 / zoom;
      const y = (y1 + y2) / 2 - h / 2 / zoom;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -x * zoom * dpr, -y * zoom * dpr);
      drawBackground(ctx, { x, y, width: w / zoom, height: h / zoom }, zoom);
      drawMindMapEdges(ctx, marks);
      for (const m of marks) drawMark(ctx, m);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [marks]);

  return <canvas ref={ref} role="img" aria-label={label} className={`block w-full ${className}`} />;
}
