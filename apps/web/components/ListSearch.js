'use client';

import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';

/**
 * A search box for a long list. Calls `onSearch` 300 ms after typing stops.
 * @param {{ onSearch: (text: string) => void, label: string, testId?: string }} props
 */
export default function ListSearch({ onSearch, label, testId = 'list-search' }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const t = setTimeout(() => onSearch(text), 300);
    return () => clearTimeout(t);
  }, [text, onSearch]);
  return (
    <div className="relative mt-6 max-w-sm">
      <Search
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
        aria-hidden="true"
      />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 100))}
        placeholder={label}
        aria-label={label}
        data-testid={testId}
        className="h-10 w-full rounded-xl border border-stone-300 bg-white pl-9 pr-9 text-sm outline-none focus:border-indigo-400"
      />
      {text && (
        <button
          type="button"
          onClick={() => setText('')}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-stone-400 hover:bg-stone-100"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
