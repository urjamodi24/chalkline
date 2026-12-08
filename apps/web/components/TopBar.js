'use client';

import Link from 'next/link';
import { BookmarkPlus, Check, History, Radio, Share2 } from 'lucide-react';
import AccountButton from './AccountButton';
import PersonAvatar from './Avatar';

/** The Chalkline logo mark: a chalk stroke on a slate tile. */
export function LogoMark({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#4f46e5" />
      <path
        d="M7 20c3-6 5-8 7-5s3 4 5 0 4-6 6-3"
        fill="none"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="23" r="2" fill="#f97362" />
    </svg>
  );
}

function Avatar({ user, you, onEdit }) {
  const face = (
    <PersonAvatar
      user={user}
      className="h-8 w-8 border-2 border-paper text-12 shadow-xs"
      title={you ? `${user.name} (you)` : user.name}
    />
  );
  if (!onEdit) return face;
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label="Change your name and picture"
      data-testid="edit-me"
      className="relative z-10 rounded-full focus-visible:outline-2 focus-visible:outline-primary"
    >
      {face}
    </button>
  );
}

export default function TopBar({
  user,
  peers,
  connected,
  mode,
  canReplay,
  onToggleReplay,
  onShare,
  copied,
  saved,
  onSave,
  onEditMe,
}) {
  const people = [
    ...(user ? [{ key: 'me', user, you: true }] : []),
    ...peers.map((p) => ({ key: p.clientId, user: p.user })),
  ];
  const shown = people.slice(0, 5);
  const extra = people.length - shown.length;

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3 sm:gap-3">
      <div className="pointer-events-auto flex min-w-0 items-center gap-2 overflow-hidden rounded-card border border-line bg-paper/95 py-1.5 pl-1.5 pr-3 shadow-card backdrop-blur sm:gap-3">
        <Link href="/" className="flex items-center gap-2" aria-label="Chalkline home">
          <LogoMark />
          <span className="hidden font-semibold tracking-tight text-ink sm:inline">Chalkline</span>
        </Link>
        <span className="h-5 w-px bg-line" aria-hidden="true" />
        <span
          className="flex items-center gap-1.5 text-12 font-medium text-ink-muted"
          data-testid="connection-status"
          data-connected={connected}
        >
          <span className="relative flex h-2 w-2">
            {connected && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            )}
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-400'}`}
            />
          </span>
          <span className="sr-only sm:not-sr-only">{connected ? 'Live' : 'Connecting…'}</span>
        </span>
        <div className="flex -space-x-2" aria-label={`${people.length} people on this board`}>
          {shown.map((p) => (
            <Avatar key={p.key} user={p.user} you={p.you} onEdit={p.you ? onEditMe : undefined} />
          ))}
          {extra > 0 && (
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-paper bg-stone-200 text-12 font-semibold text-ink-soft">
              +{extra}
            </span>
          )}
        </div>
      </div>

      <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
        {saved === false && (
          <button
            type="button"
            onClick={onSave}
            data-tip="Keep this board in My boards"
            aria-label="Save to my boards"
            data-testid="save-board"
            className="tip tip-below flex h-10 items-center gap-2 rounded-control border border-line bg-paper px-3.5 text-14 font-medium text-ink shadow-xs transition hover:border-stone-300 hover:bg-stone-50"
          >
            <BookmarkPlus size={17} aria-hidden="true" />
            <span className="hidden sm:inline">Save to my boards</span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleReplay}
          disabled={!canReplay}
          data-testid="replay-toggle"
          aria-label={mode === 'live' ? 'Replay' : 'Back to live'}
          className="flex h-10 items-center gap-2 rounded-control border border-line bg-paper px-3 text-14 font-medium text-ink shadow-xs transition hover:border-stone-300 hover:bg-stone-50 disabled:opacity-40 sm:px-3.5"
        >
          {mode === 'live' ? <History size={17} /> : <Radio size={17} />}
          <span className="hidden sm:inline">{mode === 'live' ? 'Replay' : 'Back to live'}</span>
        </button>
        <button
          type="button"
          onClick={onShare}
          data-testid="share"
          aria-label={copied ? 'Link copied' : 'Share'}
          className="flex h-10 items-center gap-2 rounded-control bg-primary px-3 text-14 font-semibold sm:px-4 text-white shadow-primary transition hover:bg-primary-hover"
        >
          {copied ? <Check size={17} /> : <Share2 size={17} />}
          <span className="hidden sm:inline">{copied ? 'Link copied' : 'Share'}</span>
        </button>
        <AccountButton compact />
      </div>
    </header>
  );
}
