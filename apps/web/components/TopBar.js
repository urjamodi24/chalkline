'use client';

import Link from 'next/link';
import { BookmarkPlus, Check, History, Radio, Share2 } from 'lucide-react';
import AccountButton from './AccountButton';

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
      <circle cx="25" cy="23" r="1.6" fill="#c7d2fe" />
    </svg>
  );
}

function Avatar({ user, you }) {
  return (
    <span
      className="grid h-8 w-8 place-items-center rounded-full border-2 border-white text-xs font-semibold text-white shadow-sm"
      style={{ background: user.color }}
      title={you ? `${user.name} (you)` : user.name}
    >
      {user.name.slice(0, 1).toUpperCase()}
    </span>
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
}) {
  const people = [
    ...(user ? [{ key: 'me', user, you: true }] : []),
    ...peers.map((p) => ({ key: p.clientId, user: p.user })),
  ];
  const shown = people.slice(0, 5);
  const extra = people.length - shown.length;

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-3">
      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white/95 py-1.5 pl-1.5 pr-3 shadow-[0_4px_20px_-6px_rgba(28,25,23,0.18)] backdrop-blur">
        <Link href="/" className="flex items-center gap-2" aria-label="Chalkline home">
          <LogoMark />
          <span className="font-semibold tracking-tight text-stone-900">Chalkline</span>
        </Link>
        <span className="h-5 w-px bg-stone-200" aria-hidden="true" />
        <span
          className="flex items-center gap-1.5 text-xs font-medium text-stone-500"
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
          {connected ? 'Live' : 'Connecting…'}
        </span>
        <div className="flex -space-x-2" aria-label={`${people.length} people on this board`}>
          {shown.map((p) => (
            <Avatar key={p.key} user={p.user} you={p.you} />
          ))}
          {extra > 0 && (
            <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-stone-200 text-xs font-semibold text-stone-600">
              +{extra}
            </span>
          )}
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-2">
        {saved === false && (
          <button
            type="button"
            onClick={onSave}
            title="Keep this board in My boards"
            data-testid="save-board"
            className="flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm transition hover:bg-stone-50"
          >
            <BookmarkPlus size={17} /> Save to my boards
          </button>
        )}
        <button
          type="button"
          onClick={onToggleReplay}
          disabled={!canReplay}
          data-testid="replay-toggle"
          className="flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm transition hover:border-stone-400 hover:bg-stone-50 disabled:opacity-40"
        >
          {mode === 'live' ? <History size={17} /> : <Radio size={17} />}
          {mode === 'live' ? 'Replay' : 'Back to live'}
        </button>
        <button
          type="button"
          onClick={onShare}
          data-testid="share"
          className="flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] transition hover:bg-indigo-500"
        >
          {copied ? <Check size={17} /> : <Share2 size={17} />}
          {copied ? 'Link copied' : 'Share'}
        </button>
        <AccountButton compact />
      </div>
    </header>
  );
}
