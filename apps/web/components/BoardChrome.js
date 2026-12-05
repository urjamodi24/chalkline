'use client';

import { PenLine, Share2, LayoutTemplate } from 'lucide-react';
import { useBusy } from './Loader';

/** Shown while the board works out who you are, shaped like the real board so nothing jumps. */
export function BoardSkeleton() {
  useBusy(true);
  return (
    <div
      className="relative h-dvh w-full overflow-hidden bg-cream"
      role="status"
      aria-label="Loading board"
    >
      <div className="absolute left-3 top-3 flex items-center gap-3 rounded-card border border-line bg-paper p-1.5 pr-4 shadow-card">
        <div className="skeleton h-8 w-8 rounded-lg" />
        <div className="skeleton h-3 w-24 rounded-pill" />
      </div>
      <div className="absolute right-3 top-3 flex gap-2">
        <div className="skeleton h-10 w-24 rounded-control" />
        <div className="skeleton h-10 w-24 rounded-control" />
      </div>
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1 rounded-card border border-line bg-paper p-1.5 shadow-float rail:bottom-auto rail:left-4 rail:top-1/2 rail:-translate-y-1/2 rail:translate-x-0 rail:flex-col">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="skeleton h-11 w-11 rounded-control" />
        ))}
      </div>
      <span className="sr-only">Loading board…</span>
    </div>
  );
}

/** A friendly hint in the middle of a blank board. It never blocks drawing. */
export function EmptyBoardHint() {
  const tips = [
    { Icon: PenLine, text: 'Press P for the pen and start drawing' },
    { Icon: LayoutTemplate, text: 'Or add a mind map or flowchart template' },
    { Icon: Share2, text: 'Share the link to draw together' },
  ];
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 grid place-items-center p-6"
      data-testid="empty-board"
    >
      <div className="max-w-sm animate-[slideIn_300ms_ease-out] text-center">
        <svg viewBox="0 0 120 60" className="mx-auto h-16 w-32 text-stone-300" aria-hidden="true">
          <path
            d="M10 45 C 30 10, 45 10, 55 30 S 80 55, 110 15"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="2 8"
          />
          <circle cx="110" cy="15" r="4" fill="var(--color-coral)" />
        </svg>
        <p className="mt-4 font-display text-24 font-semibold text-ink">A fresh, blank board</p>
        <ul className="mt-4 space-y-2 text-14 text-ink-muted">
          {tips.map(({ Icon, text }) => (
            <li key={text} className="flex items-center justify-center gap-2">
              <Icon size={15} aria-hidden="true" /> {text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
