'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { signOut, updateProfile, useAuth } from '@/lib/auth';
import { CURSOR_COLORS } from '@/lib/identity';
import { removeAvatarFile, uploadAvatar } from '@/lib/images';
import Avatar from './Avatar';
import AvatarPicker from './AvatarPicker';

/** "Sign in" for guests; an avatar with name, colour, picture and sign out for members. */
export default function AccountButton({ compact = false }) {
  const { status, user, profile } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(null);
  const [avatarError, setAvatarError] = useState(null);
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
  const avatar = profile?.avatar_url || null;
  const setAvatar = async (next) => {
    setAvatarError(null);
    const error = await updateProfile({ avatar_url: next });
    if (error) {
      // Most likely migration 0007 has not been run yet.
      console.warn('Could not save the picture', error.message);
      setAvatarError('Your picture could not be saved. Try again later.');
      return false;
    }
    return true;
  };
  const pick = async (next) => {
    const old = avatar;
    if (next === old) return;
    if ((await setAvatar(next)) && old && !old.startsWith('builtin:')) {
      removeAvatarFile(old, user.id);
    }
  };
  const upload = async (file) => {
    const url = await uploadAvatar(file, user.id);
    const old = avatar;
    if (!(await setAvatar(url))) {
      removeAvatarFile(url, user.id);
      return;
    }
    if (old && !old.startsWith('builtin:')) removeAvatarFile(old, user.id);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Account"
        aria-expanded={open}
        data-testid="account-button"
        className="rounded-full border-2 border-white shadow-sm"
      >
        <Avatar user={{ name: displayName, color, avatar }} className="h-8 w-8 text-sm" />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_12px_40px_-8px_rgba(28,25,23,0.25)]">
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
          <p className="mt-3 px-1 text-xs font-medium text-stone-500">Picture</p>
          <div className="mt-1 px-1">
            <AvatarPicker
              value={avatar}
              onPick={pick}
              onUpload={upload}
              letter={displayName.slice(0, 1).toUpperCase()}
              color={color}
            />
            {avatarError && (
              <p role="alert" className="mt-1.5 text-xs text-red-600">
                {avatarError}
              </p>
            )}
          </div>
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
