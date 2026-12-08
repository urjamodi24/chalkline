'use client';

import { useEffect, useRef, useState } from 'react';
import { Compass, HelpCircle, MessageSquare, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { startTour } from '@/lib/tour';

const SHORTCUTS = [
  ['Pen', 'P'],
  ['Eraser', 'E'],
  ['Text', 'T'],
  ['Rectangle', 'R'],
  ['Sticky note', 'S'],
  ['Start a mind map', 'M'],
  ['Undo / redo', 'Ctrl Z / Ctrl Shift Z'],
  ['Pan', 'Space + drag'],
];

/**
 * A floating "?" button with keyboard shortcuts and a link to send feedback.
 * `tour` adds "Take the tour again" (see lib/tour.js).
 * `placement` moves it to the bottom-left on the board, where the toolbar sits in the middle.
 */
export default function HelpButton({ placement = 'right', showShortcuts = false, tour = null }) {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const side = placement === 'left' ? 'left-4' : 'right-4';

  return (
    <div ref={ref} className={`fixed bottom-4 z-40 ${side}`}>
      {open && (
        <div
          role="dialog"
          aria-label="Help"
          className={`absolute bottom-full mb-3 w-72 animate-[slideIn_160ms_ease-out] rounded-card border border-line bg-paper p-4 shadow-float ${
            placement === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-14 font-semibold text-ink">Need a hand?</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close help"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-stone-100 hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>
          {showShortcuts ? (
            <dl className="mt-3 space-y-1.5 text-12">
              {SHORTCUTS.map(([what, key]) => (
                <div key={what} className="flex items-center justify-between gap-4">
                  <dt className="text-ink-soft">{what}</dt>
                  <dd>
                    <kbd className="rounded-md border border-line bg-cream px-1.5 py-0.5 font-mono text-[11px] text-ink">
                      {key}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-14 text-ink-soft">
              Open a board, press{' '}
              <kbd className="rounded border border-line bg-cream px-1 font-mono text-12">P</kbd>{' '}
              for the pen, and share the link from the top right.
            </p>
          )}
          {tour && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                startTour(tour, { profile });
              }}
              data-testid="replay-tour"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-control bg-primary px-3 py-2 text-14 font-semibold text-white transition hover:bg-primary-hover"
            >
              <Compass size={16} aria-hidden="true" /> Take the tour again
            </button>
          )}
          <a
            href="https://github.com/urjamodi24/chalkline/issues/new"
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex items-center justify-center gap-2 rounded-control border border-line px-3 py-2 text-14 font-medium text-ink transition hover:bg-stone-100"
          >
            <MessageSquare size={16} aria-hidden="true" /> Send feedback
          </a>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Help and feedback"
        aria-expanded={open}
        className="grid h-12 w-12 place-items-center rounded-full border border-line bg-paper text-ink shadow-float transition duration-200 hover:-translate-y-0.5"
      >
        <HelpCircle size={22} />
      </button>
    </div>
  );
}
