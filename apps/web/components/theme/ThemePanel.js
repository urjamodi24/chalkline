'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import {
  AA,
  FONTS,
  PATTERNS,
  PRESETS,
  accentTooFaint,
  backgroundCss,
  contrast,
  normalizeTheme,
  presetTheme,
} from '@/lib/theme';
import ImagePicker from '../ImagePicker';
import ThemeScope from './ThemeScope';

const SAVE_DELAY = 300; // ms after the last change, so dragging a colour is not a flood of saves

const label = 'text-xs font-semibold uppercase tracking-wide text-stone-500';
const segment = (on) =>
  `rounded-lg px-2.5 py-1.5 text-xs font-medium ${
    on ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
  }`;

function ColourInput({ value, onChange, name, testId }) {
  return (
    <label className="flex items-center gap-2 text-sm text-stone-700">
      <input
        type="color"
        value={value.toLowerCase()}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        aria-label={name}
        data-testid={testId}
        className="h-9 w-12 cursor-pointer rounded-lg border border-stone-200 bg-white p-1"
      />
      <span className="font-mono text-xs text-stone-500">{value.toUpperCase()}</span>
    </label>
  );
}

const TYPES = [
  ['solid', 'Colour'],
  ['gradient', 'Gradient'],
  ['pattern', 'Pattern'],
  ['image', 'Picture'],
];

/** A solid colour, gradient, pattern or picture, for the page or one side of a card. */
function BackgroundEditor({ value, onChange, name, inlineLeft, testId }) {
  const bg = value;
  const set = (fields) => onChange({ ...bg, ...fields });
  return (
    <div className="grid gap-2.5" data-testid={testId}>
      <div
        className="inline-flex w-fit rounded-xl bg-stone-100 p-1"
        role="group"
        aria-label={`${name} type`}
      >
        {TYPES.map(([type, text]) => (
          <button
            key={type}
            type="button"
            onClick={() =>
              set({
                type,
                gradient: bg.gradient || [bg.color || '#E0E7FF', '#FCE7F3'],
                angle: bg.angle ?? 135,
                pattern: bg.pattern || 'dots',
                dim: bg.dim ?? 0.45,
                // A picture that is no longer shown is not kept (it may be large).
                image: type === 'image' ? bg.image : undefined,
              })
            }
            aria-pressed={bg.type === type}
            data-testid={`${testId}-${type}`}
            className={segment(bg.type === type)}
          >
            {text}
          </button>
        ))}
      </div>
      {bg.type === 'gradient' ? (
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-3">
            <ColourInput
              value={bg.gradient[0]}
              onChange={(c) => set({ gradient: [c, bg.gradient[1]] })}
              name={`${name} gradient start`}
            />
            <ColourInput
              value={bg.gradient[1]}
              onChange={(c) => set({ gradient: [bg.gradient[0], c] })}
              name={`${name} gradient end`}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Angle
            <input
              type="range"
              min={0}
              max={360}
              step={15}
              value={bg.angle ?? 135}
              onChange={(e) => set({ angle: Number(e.target.value) })}
              className="flex-1 accent-indigo-600"
            />
          </label>
        </div>
      ) : bg.type === 'image' ? (
        <div className="grid gap-2">
          <ImagePicker
            image={bg.image}
            onChange={(image) => set({ image: image || undefined })}
            label={`${name} picture`}
            inlineLeft={inlineLeft}
            testId={`${testId}-picture`}
          />
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Darken
            <input
              type="range"
              min={0.3}
              max={0.8}
              step={0.05}
              value={bg.dim ?? 0.45}
              onChange={(e) => set({ dim: Number(e.target.value) })}
              aria-label={`Darken the ${name} picture`}
              className="flex-1 accent-indigo-600"
            />
          </label>
          <p className="text-xs text-stone-500">
            Pictures are darkened so white text stays readable on them.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <ColourInput
            value={bg.color || '#FFFFFF'}
            onChange={(c) => set({ color: c })}
            name={`${name} colour`}
            testId={`${testId}-colour`}
          />
          {bg.type === 'pattern' && (
            <select
              value={bg.pattern}
              onChange={(e) => set({ pattern: e.target.value })}
              aria-label={`${name} pattern`}
              className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm"
            >
              {PATTERNS.map((p) => (
                <option key={p} value={p}>
                  {p[0].toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}

/** A small sample in the theme, so changes can be seen before closing the panel. */
function Preview({ kind, theme }) {
  return (
    <ThemeScope theme={theme} className="rounded-2xl bg-[#FAF8F5] p-4" data-testid="theme-preview">
      {kind === 'deck' ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="cl-face-front grid h-28 place-items-center rounded-xl border border-stone-200 bg-white p-3 text-center font-semibold text-stone-900">
            Photosynthesis
          </div>
          <div className="cl-face-back grid h-28 place-items-center rounded-xl border border-stone-200 bg-white p-3 text-center text-sm text-stone-700">
            How plants turn sunlight into food
          </div>
          <span className="col-span-2 justify-self-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
            Show answer
          </span>
        </div>
      ) : (
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">Question 1</p>
          <p className="mt-1 font-semibold text-stone-900">Which planet is closest to the Sun?</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <span className="rounded-lg border border-indigo-500 bg-indigo-50 px-3 py-2 font-medium text-indigo-900">
              Mercury
            </span>
            <span className="rounded-lg border border-stone-200 bg-white px-3 py-2 font-medium text-stone-800">
              Venus
            </span>
          </div>
          <span className="mt-3 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
            Hand in
          </span>
        </div>
      )}
    </ThemeScope>
  );
}

/**
 * The Customize panel for a quiz or deck's look. Edits show in the preview straight away and
 * are saved shortly after (and when the panel closes).
 * @param {object} p
 * @param {'quiz' | 'deck'} p.kind
 * @param {object | null} p.theme  as saved; null is the default look
 * @param {(theme: object | null) => void} p.onChange  saves the theme
 * @param {() => void} p.onClose
 * @param {number} [p.inlineLeft]  room left for pictures kept inside the document
 */
export default function ThemePanel({ kind, theme, onChange, onClose, inlineLeft }) {
  // The draft is kept as edited (not normalised), so choosing "Picture" before a picture is
  // added does not jump back to a colour. Everything that reads it normalises it.
  const [draft, setDraft] = useState(theme || null);
  const pending = useRef(null);
  const save = useRef(onChange);
  useEffect(() => {
    save.current = onChange;
  });

  useEffect(() => {
    if (pending.current === null) return;
    const t = setTimeout(() => {
      save.current(pending.current.value);
      pending.current = null;
    }, SAVE_DELAY);
    return () => clearTimeout(t);
  }, [draft]);

  // Closing the panel saves what is still waiting.
  useEffect(
    () => () => {
      if (pending.current) save.current(pending.current.value);
    },
    [],
  );

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const update = (next) => {
    pending.current = { value: next };
    setDraft(next);
  };
  const shown = normalizeTheme(draft);
  // Editing anything starts from the current look (Classic when there is none).
  const edit = (fields) =>
    update({ ...(shown || presetTheme('classic')), ...draft, ...fields, preset: 'custom' });
  const current = shown || presetTheme('classic');
  const faint = shown && accentTooFaint(shown);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close the Customize panel"
        onClick={onClose}
        className="absolute inset-0 bg-stone-900/20"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Customize the look"
        data-testid="theme-panel"
        className="relative flex h-full w-full max-w-sm flex-col overflow-y-auto border-l border-stone-200 bg-white shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-100 bg-white px-5 py-4">
          <h2 className="font-semibold text-stone-900">Customize the look</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            data-testid="theme-close"
            className="grid h-9 w-9 place-items-center rounded-lg text-stone-500 hover:bg-stone-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid gap-6 px-5 py-5">
          <Preview kind={kind} theme={draft} />

          <section className="grid gap-2">
            <h3 className={label}>Ready-made looks</h3>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => update(null)}
                aria-pressed={!draft}
                data-testid="preset-default"
                className={`rounded-xl border p-2 text-left text-xs font-medium ${
                  !draft ? 'border-indigo-500 ring-1 ring-indigo-500' : 'border-stone-200'
                }`}
              >
                <span className="mb-1.5 block h-8 rounded-lg border border-stone-200 bg-[#FAF8F5]" />
                Default
              </button>
              {Object.entries(PRESETS).map(([id, p]) => {
                const on = shown?.preset === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => update(presetTheme(id))}
                    aria-pressed={on}
                    data-testid={`preset-${id}`}
                    className={`rounded-xl border p-2 text-left text-xs font-medium ${
                      on ? 'border-indigo-500 ring-1 ring-indigo-500' : 'border-stone-200'
                    }`}
                  >
                    <span
                      className="relative mb-1.5 block h-8 rounded-lg border border-stone-200"
                      style={{ background: backgroundCss(p.background) }}
                    >
                      <span
                        className="absolute bottom-1.5 right-1.5 h-3 w-3 rounded-full"
                        style={{ background: p.accent }}
                      />
                    </span>
                    {p.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="grid gap-2">
            <h3 className={label}>Background</h3>
            <BackgroundEditor
              value={{ ...current.background, ...(draft?.background || {}) }}
              onChange={(background) =>
                edit({ background: { ...(draft?.background || {}), ...background } })
              }
              name="background"
              inlineLeft={inlineLeft}
              testId="theme-background"
            />
          </section>

          <section className="grid gap-2">
            <h3 className={label}>{kind === 'deck' ? 'Tiles and panels' : 'Question cards'}</h3>
            <ColourInput
              value={current.surface}
              onChange={(surface) => edit({ surface })}
              name="Card colour"
              testId="theme-surface"
            />
          </section>

          {kind === 'deck' && (
            <>
              <section className="grid gap-2">
                <h3 className={label}>Front of each card</h3>
                <BackgroundEditor
                  value={{ ...current.cardFront, ...(draft?.cardFront || {}) }}
                  onChange={(cardFront) =>
                    edit({ cardFront: { ...(draft?.cardFront || {}), ...cardFront } })
                  }
                  name="card front"
                  inlineLeft={inlineLeft}
                  testId="theme-front"
                />
              </section>
              <section className="grid gap-2">
                <h3 className={label}>Back of each card</h3>
                <BackgroundEditor
                  value={{ ...current.cardBack, ...(draft?.cardBack || {}) }}
                  onChange={(cardBack) =>
                    edit({ cardBack: { ...(draft?.cardBack || {}), ...cardBack } })
                  }
                  name="card back"
                  inlineLeft={inlineLeft}
                  testId="theme-back"
                />
              </section>
            </>
          )}

          <section className="grid gap-2">
            <h3 className={label}>Font</h3>
            <div className="grid gap-1.5" role="radiogroup" aria-label="Font">
              {FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={current.font === f.id && !!draft}
                  onClick={() => edit({ font: f.id })}
                  data-testid={`theme-font-${f.id}`}
                  style={{ fontFamily: f.css }}
                  className={`rounded-lg border px-3 py-2 text-left ${
                    current.font === f.id && draft
                      ? 'border-indigo-500 bg-indigo-50'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {f.label} <span className="text-stone-500">· The quick brown fox</span>
                </button>
              ))}
            </div>
          </section>

          <section className="grid gap-2">
            <h3 className={label}>Accent colour</h3>
            <ColourInput
              value={current.accent}
              onChange={(accent) => edit({ accent })}
              name="Accent colour"
              testId="theme-accent"
            />
            {faint && (
              <p
                className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
                role="status"
                data-testid="accent-warning"
              >
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                This colour is hard to read on the cards (contrast{' '}
                {contrast(shown.accent, shown.surface).toFixed(1)}:1, aim for {AA}:1 or more). Try a
                darker or lighter shade.
              </p>
            )}
          </section>

          {draft && (
            <button
              type="button"
              onClick={() => update(null)}
              className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              <RotateCcw size={16} /> Back to the default look
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
