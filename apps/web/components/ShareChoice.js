'use client';

import { Lock, Share2 } from 'lucide-react';

/** "Only me", or one of the people this entry can be shared with (see lib/tutors.js). */
export const PRIVATE = 'private';

export const targetLabel = (t) =>
  t.why === 'former'
    ? t.name
    : t.why === 'tutor'
      ? `${t.name} (your tutor)`
      : `${t.name} (made this)`;

/** Words for who can read an entry, e.g. "Shared with Ms Shah". */
export function sharedText(target) {
  return target ? `Shared with ${target.name}` : 'Only you can see this';
}

/**
 * @param {{ value: string, onChange: (key: string) => void, targets: { key: string, name: string, why: string }[], id?: string, testId?: string, compact?: boolean }} props
 */
export default function ShareChoice({ value, onChange, targets, id, testId, compact = false }) {
  const shared = value !== PRIVATE;
  return (
    <span className="inline-flex items-center gap-1.5">
      {shared ? (
        <Share2 size={compact ? 12 : 15} className="shrink-0 text-indigo-600" aria-hidden="true" />
      ) : (
        <Lock size={compact ? 12 : 15} className="shrink-0 text-stone-400" aria-hidden="true" />
      )}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testId}
        aria-label="Who can read this entry"
        className={`max-w-full rounded-lg border border-stone-200 bg-white ${
          compact ? 'px-1 py-0.5 text-xs' : 'px-2 py-1.5 text-sm'
        } ${shared ? 'font-medium text-indigo-700' : 'text-stone-700'}`}
      >
        <option value={PRIVATE}>Only me</option>
        {targets.map((t) => (
          <option key={t.key} value={t.key}>
            {targetLabel(t)}
          </option>
        ))}
      </select>
    </span>
  );
}
