'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { signOut, updateProfile, useAuth } from '@/lib/auth';
import { CURSOR_COLORS } from '@/lib/identity';

/** "Sign in" for guests; an avatar with name, colour and sign out for members. */
export default function AccountButton({ compact = false }) {
  const { status, user, profile } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  if (status === 'disabled' || status === 'loading') return null;

  if (status === 'signedOut') {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(pathname)}`}
        data-testid="sign-in-link"
        className={`rounded-xl px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-100 ${
          compact ? 'border border-stone-300 bg-white shadow-sm' : ''
        }`}
      >
        Sign in
      </Link>
    );
  }

  const displayName = profile?.display_name || user.email;
  const color = profile?.color || '#4f46e5';
  const saveName = async () => {
    if (name !== null && name.trim() && name.trim() !== profile?.display_name) {
      await updateProfile({ display_name: name.trim().slice(0, 32) });
    }
    setName(null);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account"
        aria-expanded={open}
        data-testid="account-button"
        className="grid h-9 w-9 place-items-center rounded-full border-2 border-white text-sm font-semibold text-white shadow-sm"
        style={{ background: color }}
      >
        {displayName.slice(0, 1).toUpperCase()}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_12px_40px_-8px_rgba(28,25,23,0.25)]">
          <p className="truncate px-1 text-xs text-stone-500">{user.email}</p>
          <label
            className="mt-3 block px-1 text-xs font-medium text-stone-500"
            htmlFor="display-name"
          >
            Name others see
          </label>
          <input
            id="display-name"
            value={name ?? profile?.display_name ?? ''}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            maxLength={32}
            className="mt-1 w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm outline-none focus:border-indigo-500"
          />
          <p className="mt-3 px-1 text-xs font-medium text-stone-500">Cursor colour</p>
          <div className="mt-1 flex gap-1.5 px-1">
            {CURSOR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => updateProfile({ color: c })}
                aria-label={`Cursor colour ${c}`}
                className={`h-6 w-6 rounded-full ${color === c ? 'ring-2 ring-stone-900 ring-offset-1' : ''}`}
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="mt-3 border-t border-stone-100 pt-2">
            <Link
              href="/boards"
              className="block rounded-lg px-2 py-1.5 text-sm hover:bg-stone-100"
            >
              My boards
            </Link>
            <Link href="/decks" className="block rounded-lg px-2 py-1.5 text-sm hover:bg-stone-100">
              My decks
            </Link>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                signOut();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-stone-700 hover:bg-stone-100"
            >
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
