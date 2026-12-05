'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';

/*
 * Two loaders:
 * - TopLoader: a thin bar along the top of the window, while a page is opening or loading.
 * - PageLoader: an animated chalk line drawn in the middle of the page, with a message.
 * A PageLoader on screen also keeps the top bar running.
 */

let busy = 0;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Keeps the top bar running while `active` is true. */
export function useBusy(active = true) {
  useEffect(() => {
    if (!active) return;
    busy += 1;
    emit();
    return () => {
      busy -= 1;
      emit();
    };
  }, [active]);
}

/** The animated chalk line: a wave drawn over and over, like the logo. */
export function ChalkLoader({ size = 72 }) {
  return (
    <svg
      viewBox="0 0 64 40"
      width={size}
      height={(size * 40) / 64}
      className="chalk-loader"
      aria-hidden="true"
    >
      <path
        d="M6 28c6-12 10-16 14-10s6 8 10 0 8-12 12-6 6 8 16-2"
        pathLength="1"
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="58" cy="33" r="3.5" fill="var(--color-coral)" />
    </svg>
  );
}

/**
 * A loading screen for the middle of a page.
 * @param {{ label?: string, className?: string }} props
 */
export default function PageLoader({ label = 'Loading…', className = 'min-h-[60vh]' }) {
  useBusy(true);
  return (
    <div
      className={`grid place-items-center px-6 ${className}`}
      role="status"
      aria-live="polite"
      data-testid="page-loader"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <ChalkLoader />
        <p className="text-16 font-medium text-ink-soft">{label}</p>
      </div>
    </div>
  );
}

/** True for a click that opens another page of this site in this tab. */
function isNavigation(e) {
  // Next's <Link> cancels the click to navigate itself, so cancelled clicks still count.
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
    return false;
  }
  const a = e.target.closest?.('a[href]');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return false;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  return url.pathname !== window.location.pathname;
}

/** The bar along the top. Put it once in the root layout. */
export function TopLoader() {
  const pathname = usePathname();
  const working = useSyncExternalStore(
    subscribe,
    () => busy > 0,
    () => false,
  );
  const [navigating, setNavigating] = useState(null); // the path we left
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onClick = (e) => {
      if (isNavigation(e)) setNavigating(window.location.pathname);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  // The new page has arrived.
  const arrived = navigating !== null && navigating !== pathname;
  const active = working || (navigating !== null && !arrived);

  useEffect(() => {
    if (arrived) {
      // The navigation finished; the clicked link no longer matters.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNavigating(null);
    }
  }, [arrived]);

  // Give up on a navigation that never arrives (a cancelled or failed one).
  useEffect(() => {
    if (navigating === null) return;
    const t = setTimeout(() => setNavigating(null), 15000);
    return () => clearTimeout(t);
  }, [navigating]);

  // Stay on screen briefly after finishing, so the bar can fill up and fade.
  useEffect(() => {
    if (active) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShown(true);
      return;
    }
    const t = setTimeout(() => setShown(false), 400);
    return () => clearTimeout(t);
  }, [active]);

  if (!shown && !active) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]"
      aria-hidden="true"
      data-testid="top-loader"
    >
      <div
        className={`top-loader h-full bg-primary shadow-[0_0_8px_var(--color-primary)] ${
          active ? 'top-loader-run' : 'top-loader-done'
        }`}
      />
    </div>
  );
}
