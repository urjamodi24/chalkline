'use client';

import { Copy } from 'lucide-react';
import { useDuplicateTemplate } from '@/lib/templateSeed';

/** Copies a template into a new quiz, deck or board of your own and opens it to edit. */
export default function DuplicateButton({ template, size = 'md' }) {
  const { start, busy, error } = useDuplicateTemplate(template);
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2.5',
  };
  return (
    <div>
      <button
        type="button"
        onClick={start}
        disabled={busy}
        data-testid={`duplicate-${template.id}`}
        className={`flex items-center gap-2 rounded-xl bg-indigo-600 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500 disabled:opacity-60 ${sizes[size]}`}
      >
        <Copy size={size === 'sm' ? 14 : 18} /> {busy ? 'Copying…' : 'Duplicate & Edit'}
      </button>
      {error && (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
