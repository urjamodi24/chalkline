'use client';

import { useMemo } from 'react';
import { shuffle } from '@chalkline/shared';

/** A repeatable "random" generator from a string, so shuffles stay put between renders. */
function seededRandom(seed) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function Choice({ selected, onClick, disabled, children, testId }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      data-testid={testId}
      className={`rounded-xl border px-4 py-3 text-left font-medium transition disabled:cursor-default ${
        selected
          ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-1 ring-indigo-500'
          : 'border-stone-200 bg-white text-stone-800 hover:border-indigo-300'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Lets a student answer one question. `value` is the response in the shape
 * gradeQuestion expects; `onChange` receives the new response.
 */
export default function QuestionInput({ q, value, onChange, disabled = false }) {
  const shuffledRight = useMemo(
    () =>
      q.type === 'match'
        ? shuffle(
            q.pairs.map((p, i) => ({ text: p[1], index: i })),
            seededRandom(q.id),
          )
        : [],
    [q],
  );

  if (q.type === 'mcq') {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((opt, i) => (
          <Choice
            key={i}
            selected={value === i}
            onClick={() => onChange(i)}
            disabled={disabled}
            testId={`option-${i}`}
          >
            {opt}
          </Choice>
        ))}
      </div>
    );
  }

  if (q.type === 'truefalse') {
    return (
      <div className="grid grid-cols-2 gap-2">
        {[true, false].map((v) => (
          <Choice
            key={String(v)}
            selected={value === v}
            onClick={() => onChange(v)}
            disabled={disabled}
            testId={`option-${v}`}
          >
            {v ? 'True' : 'False'}
          </Choice>
        ))}
      </div>
    );
  }

  if (q.type === 'gap') {
    return (
      <input
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder="Type the missing word"
        aria-label="Your answer"
        data-testid="gap-input"
        className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-lg outline-none focus:border-indigo-500"
      />
    );
  }

  if (q.type === 'match') {
    const response = value || {};
    return (
      <div className="grid gap-2">
        {q.pairs.map((p, i) => (
          <label key={i} className="grid grid-cols-[1fr_1fr] items-center gap-3">
            <span className="rounded-xl bg-stone-100 px-4 py-2.5 font-medium text-stone-800">
              {p[0]}
            </span>
            <select
              value={response[i] ?? ''}
              onChange={(e) =>
                onChange({
                  ...response,
                  [i]: e.target.value === '' ? undefined : Number(e.target.value),
                })
              }
              disabled={disabled}
              aria-label={`Match for ${p[0]}`}
              data-testid={`match-${i}`}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-500"
            >
              <option value="">Choose…</option>
              {shuffledRight.map((r) => (
                <option key={r.index} value={r.index}>
                  {r.text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  }
  return null;
}

/** The right answer, written out, for showing after grading. */
export function rightAnswer(q) {
  switch (q.type) {
    case 'mcq':
      return q.options[q.answer];
    case 'truefalse':
      return q.answer ? 'True' : 'False';
    case 'gap':
      return [q.answer, ...(q.alternatives || [])].join(' or ');
    case 'match':
      return q.pairs.map((p) => `${p[0]} = ${p[1]}`).join(', ');
    default:
      return '';
  }
}
