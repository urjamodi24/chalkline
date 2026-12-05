'use client';

import { useState } from 'react';
import { BringToFront, SendToBack, Trash2, Ungroup, X } from 'lucide-react';
import { INK_COLORS, WIDTHS } from './Toolbar';

const NAMES = {
  pen: 'Stroke',
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  diamond: 'Diamond',
  line: 'Line',
  arrow: 'Arrow',
  text: 'Text',
  sticky: 'Sticky note',
  node: 'Mind map node',
};

function Section({ title, children }) {
  return (
    <div className="border-t border-stone-100 px-4 py-3 first:border-t-0">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-400">{title}</p>
      {children}
    </div>
  );
}

/**
 * Slide-out panel on the right for the selected mark: width, colour, opacity and layer.
 * Every change is sent as one update event, so it syncs, undoes and replays like a stroke.
 */
export default function PropertiesPanel({
  mark,
  groupSize = 1,
  onUngroup,
  onChange,
  onFront,
  onBack,
  onDelete,
  onClose,
}) {
  const grouped = groupSize > 1;
  // While dragging the opacity slider, show the value locally and send it once on release.
  const [draftOpacity, setDraftOpacity] = useState(null);
  const opacity = draftOpacity ?? mark.opacity ?? 1;
  const commitOpacity = () => {
    if (draftOpacity !== null && draftOpacity !== (mark.opacity ?? 1)) {
      onChange({ opacity: draftOpacity });
    }
    setDraftOpacity(null);
  };
  const hasWidth = !grouped && mark.tool !== 'sticky' && mark.tool !== 'node';

  return (
    <aside
      className="pointer-events-auto absolute right-3 top-20 z-30 w-64 animate-[slideIn_160ms_ease-out] overflow-hidden rounded-2xl border border-stone-200/80 bg-white/95 shadow-[0_12px_40px_-10px_rgba(28,25,23,0.3)] backdrop-blur"
      data-testid="properties-panel"
      aria-label="Selection properties"
    >
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <p className="text-sm font-semibold text-stone-900">
          {grouped ? `Group of ${groupSize}` : NAMES[mark.tool] || 'Selection'}
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Clear selection"
          className="grid h-7 w-7 place-items-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        >
          <X size={16} />
        </button>
      </div>

      {grouped && (
        <Section title="Group">
          <p className="mb-2 text-xs leading-relaxed text-stone-500">
            Drag any piece to move them all. Alt + click picks one piece on its own.
          </p>
          <button
            type="button"
            onClick={onUngroup}
            data-testid="prop-ungroup"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-200 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <Ungroup size={15} /> Ungroup
          </button>
        </Section>
      )}

      {hasWidth && (
        <Section title={mark.tool === 'text' ? 'Size' : 'Stroke width'}>
          <div className="flex gap-1">
            {WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onChange({ width: w })}
                aria-label={`Width ${w}`}
                aria-pressed={mark.width === w}
                data-testid={`prop-width-${w}`}
                className={`grid h-9 flex-1 place-items-center rounded-lg ${
                  mark.width === w ? 'bg-indigo-50 ring-1 ring-indigo-300' : 'hover:bg-stone-100'
                }`}
              >
                <span
                  className="rounded-full bg-stone-800"
                  style={{ width: w + 3, height: w + 3 }}
                />
              </button>
            ))}
          </div>
        </Section>
      )}

      <Section title="Colour">
        <div className="grid grid-cols-8 gap-1.5">
          {INK_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChange({ color: c })}
              aria-label={`Colour ${c}`}
              aria-pressed={mark.color === c}
              data-testid={`prop-color-${c.slice(1)}`}
              className={`aspect-square rounded-full transition-transform hover:scale-110 ${
                mark.color === c ? 'ring-2 ring-indigo-600 ring-offset-2' : ''
              }`}
              style={{ background: c }}
            />
          ))}
        </div>
      </Section>

      <Section title="Opacity">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setDraftOpacity(Number(e.target.value))}
            onPointerUp={commitOpacity}
            onKeyUp={commitOpacity}
            onBlur={commitOpacity}
            aria-label="Opacity"
            data-testid="prop-opacity"
            className="h-1.5 flex-1 cursor-pointer accent-indigo-600"
          />
          <span className="w-9 text-right font-mono text-xs tabular-nums text-stone-500">
            {Math.round(opacity * 100)}%
          </span>
        </div>
      </Section>

      <Section title="Layer">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onFront}
            data-testid="prop-front"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <BringToFront size={15} /> To front
          </button>
          <button
            type="button"
            onClick={onBack}
            data-testid="prop-back"
            className="flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
          >
            <SendToBack size={15} /> To back
          </button>
        </div>
      </Section>

      <div className="border-t border-stone-100 p-2">
        <button
          type="button"
          onClick={onDelete}
          data-testid="prop-delete"
          className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-red-600 hover:bg-red-50"
        >
          <Trash2 size={15} /> {grouped ? 'Delete group' : 'Delete'}
        </button>
      </div>
    </aside>
  );
}
