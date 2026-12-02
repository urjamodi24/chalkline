'use client';

import { Minus, Plus } from 'lucide-react';

/** Zoom out, current zoom (click to reset), zoom in. */
export default function ZoomControls({ zoom, onZoomIn, onZoomOut, onReset }) {
  return (
    <div className="pointer-events-auto flex items-center rounded-xl border border-stone-200/80 bg-white/95 p-1 shadow-[0_4px_20px_-6px_rgba(28,25,23,0.18)] backdrop-blur">
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Zoom out"
        className="grid h-8 w-8 place-items-center rounded-lg text-stone-600 hover:bg-stone-100"
      >
        <Minus size={16} />
      </button>
      <button
        type="button"
        onClick={onReset}
        title="Reset view (Ctrl+0)"
        data-testid="zoom-reset"
        className="h-8 min-w-14 rounded-lg px-1 font-mono text-xs tabular-nums text-stone-600 hover:bg-stone-100"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Zoom in"
        className="grid h-8 w-8 place-items-center rounded-lg text-stone-600 hover:bg-stone-100"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
