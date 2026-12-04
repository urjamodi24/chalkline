'use client';

import { Minus, Plus } from 'lucide-react';

/** Zoom out, current zoom (click to reset), zoom in. */
export default function ZoomControls({ zoom, onZoomIn, onZoomOut, onReset }) {
  return (
    <div className="pointer-events-auto flex items-center rounded-control border border-line bg-paper/95 p-1 shadow-card backdrop-blur">
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Zoom out"
        data-tip="Zoom out · Ctrl −"
        className="tip grid h-8 w-8 place-items-center rounded-lg text-ink-soft hover:bg-stone-100 hover:text-ink"
      >
        <Minus size={16} />
      </button>
      <button
        type="button"
        onClick={onReset}
        data-tip="Reset view · Ctrl 0"
        aria-label={`Zoom ${Math.round(zoom * 100)}%, reset view`}
        data-testid="zoom-reset"
        className="tip h-8 min-w-14 rounded-lg px-1 font-mono text-12 tabular-nums text-ink-soft hover:bg-stone-100 hover:text-ink"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Zoom in"
        data-tip="Zoom in · Ctrl +"
        className="tip tip-end grid h-8 w-8 place-items-center rounded-lg text-ink-soft hover:bg-stone-100 hover:text-ink"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
