'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import { optionImage, optionText } from '@chalkline/shared';
import Picture from '../Picture';

/** Options with pictures are shown as a 2-by-2 grid of picture cards, even on phones. */
const optionGrid = (options) =>
  `grid gap-2 ${options.some(optionImage) ? 'grid-cols-2' : 'sm:grid-cols-2'}`;

/** An option's picture (if any) above its text. Picture-only options are named for screen readers by their alt text. */
function OptionContent({ opt, i }) {
  const image = optionImage(opt);
  const text = optionText(opt);
  if (!image) return text;
  return (
    <span className="grid flex-1 gap-2">
      <Picture image={image} className="h-32 w-full rounded-lg bg-stone-50 sm:h-40" />
      {text ? <span>{text}</span> : !image.alt && <span className="sr-only">Option {i + 1}</span>}
    </span>
  );
}

/** True when the student has given an answer they could send. */
export function isAnswered(q, r) {
  if (r === undefined || r === null || r === '') return false;
  if (q.type === 'match')
    return Object.values(r).filter((v) => v !== undefined).length === q.left.length;
  if (q.type === 'multi') return Array.isArray(r) && r.length > 0;
  return true;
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
 * Lets a student answer one question. `q` is the question as the server sends it to
 * students: no answers, and for match questions the left items plus the right items in a
 * shuffled order. `value` is the response; `onChange` receives the new one.
 * Match responses map each left item's index to the chosen right text; multi responses are
 * the chosen indexes; order responses are the items' text in the chosen order; number
 * responses are the typed text (the server reads it as a number).
 */
export default function QuestionInput({ q, value, onChange, disabled = false }) {
  if (q.type === 'mcq') {
    return (
      <div className={optionGrid(q.options)}>
        {q.options.map((opt, i) => (
          <Choice
            key={i}
            selected={value === i}
            onClick={() => onChange(i)}
            disabled={disabled}
            testId={`option-${i}`}
          >
            <OptionContent opt={opt} i={i} />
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
        placeholder="Type your answer"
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
        {q.left.map((left, i) => (
          <label key={i} className="grid grid-cols-[1fr_1fr] items-center gap-3">
            <span className="rounded-xl bg-stone-100 px-4 py-2.5 font-medium text-stone-800">
              {left}
            </span>
            <select
              value={response[i] ?? ''}
              onChange={(e) =>
                onChange({
                  ...response,
                  [i]: e.target.value === '' ? undefined : e.target.value,
                })
              }
              disabled={disabled}
              aria-label={`Match for ${left}`}
              data-testid={`match-${i}`}
              className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 outline-none focus:border-indigo-500"
            >
              <option value="">Choose…</option>
              {q.right.map((text) => (
                <option key={text} value={text}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  }
  if (q.type === 'multi') {
    const picked = Array.isArray(value) ? value : [];
    return (
      <div className="grid gap-2">
        <p className="text-sm text-stone-500">Choose all that apply.</p>
        <div className={optionGrid(q.options)}>
          {q.options.map((opt, i) => (
            <Choice
              key={i}
              selected={picked.includes(i)}
              onClick={() =>
                onChange(
                  picked.includes(i)
                    ? picked.filter((p) => p !== i)
                    : [...picked, i].sort((a, b) => a - b),
                )
              }
              disabled={disabled}
              testId={`option-${i}`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-xs ${
                    picked.includes(i)
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-stone-300 bg-white'
                  }`}
                  aria-hidden="true"
                >
                  {picked.includes(i) ? '✓' : ''}
                </span>
                <OptionContent opt={opt} i={i} />
              </span>
            </Choice>
          ))}
        </div>
      </div>
    );
  }

  if (q.type === 'order') {
    const items = Array.isArray(value) && value.length === q.items.length ? value : q.items;
    const move = (i, d) => {
      const next = [...items];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      onChange(next);
    };
    const arrow =
      'grid h-9 w-9 place-items-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30';
    return (
      <div className="grid gap-2">
        <p className="text-sm text-stone-500">Use the arrows to put them in the right order.</p>
        <ol className="grid gap-2" data-testid="order-list">
          {items.map((item, i) => (
            <li
              key={item}
              className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white py-1.5 pl-4 pr-1.5"
              data-testid="order-item"
            >
              <span className="w-5 text-sm font-semibold text-stone-400">{i + 1}</span>
              <span className="flex-1 font-medium text-stone-800">{item}</span>
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={disabled || i === 0}
                aria-label={`Move ${item} up`}
                data-testid={`order-up-${i}`}
                className={arrow}
              >
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={disabled || i === items.length - 1}
                aria-label={`Move ${item} down`}
                data-testid={`order-down-${i}`}
                className={arrow}
              >
                <ArrowDown size={16} />
              </button>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (q.type === 'number') {
    return (
      <input
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        inputMode="decimal"
        placeholder="Type a number, e.g. 42 or 3.5"
        aria-label="Your answer"
        data-testid="number-input"
        className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-lg outline-none focus:border-indigo-500 sm:w-64"
      />
    );
  }

  return null;
}
