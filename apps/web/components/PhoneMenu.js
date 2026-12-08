'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import NewSharedBadge from './NewSharedBadge';

/** The app's sections in a drop-down menu, shown on phones only. */
export default function PhoneMenu({ links }) {
  const pathname = usePathname();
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

  return (
    <div ref={ref} className="relative sm:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Menu"
        aria-expanded={open}
        data-testid="app-menu"
        className="relative grid h-10 w-10 place-items-center rounded-control text-ink-soft hover:bg-stone-100"
      >
        {open ? <X size={20} /> : <Menu size={20} />}
        {!open && <NewSharedBadge dot />}
      </button>
      {open && (
        <nav
          aria-label="Main"
          className="absolute right-0 top-full z-50 mt-2 grid w-52 gap-0.5 rounded-card border border-line bg-paper p-2 shadow-float"
        >
          {links.map((l) => {
            const here = pathname === l.href || pathname.startsWith(`${l.href}/`);
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                aria-current={here ? 'page' : undefined}
                className={`rounded-control px-3 py-2.5 text-14 font-medium hover:bg-stone-100 ${
                  here ? 'bg-primary-tint text-primary' : 'text-ink-soft'
                }`}
              >
                {l.label}
                {l.href === '/dashboard' && <NewSharedBadge />}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
