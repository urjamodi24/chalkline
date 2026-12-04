import { Eraser, Pencil, Redo2, Square, Type, Undo2 } from 'lucide-react';

/** A small cursor arrow with a name tag, like the ones on a real board. */
function MockCursor({ name, color, className }) {
  return (
    <div className={`pointer-events-none absolute ${className}`} aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 18 18">
        <path d="M2 2l5 14 2-6 6-2z" fill={color} stroke="white" strokeWidth="1.5" />
      </svg>
      <span
        className="-mt-1 ml-3 block rounded-pill px-2 py-0.5 text-12 font-semibold text-white shadow-xs"
        style={{ background: color }}
      >
        {name}
      </span>
    </div>
  );
}

const TOOLS = [
  { Icon: Pencil, label: 'Pen', active: true },
  { Icon: Square, label: 'Shapes' },
  { Icon: Type, label: 'Text' },
  { Icon: Eraser, label: 'Eraser' },
  { Icon: Undo2, label: 'Undo' },
  { Icon: Redo2, label: 'Redo' },
];

/**
 * The hero illustration: a board mid-lesson with two live cursors,
 * the pen toolbar and the replay timeline. Pure markup and CSS, no canvas.
 */
export default function BoardMockup() {
  return (
    <figure
      className="relative w-full overflow-hidden rounded-[20px] border border-line bg-paper shadow-lift"
      aria-label="Preview of a Chalkline board: a tutor and a student drawing a right triangle, with the replay timeline below"
    >
      {/* Window bar */}
      <div className="flex items-center justify-between border-b border-line bg-cream/60 px-4 py-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-stone-300" />
        </div>
        <span className="flex items-center gap-1.5 text-12 font-medium text-ink-muted">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Live · 2 people
        </span>
      </div>

      {/* Canvas */}
      <div className="paper-dots relative aspect-[4/3] sm:aspect-[16/11]">
        <svg viewBox="0 0 400 270" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {/* triangle */}
          <path
            d="M70 210 L70 80 L250 210 Z"
            fill="none"
            stroke="#1a1b2e"
            strokeWidth="3"
            strokeLinejoin="round"
            pathLength="1"
            strokeDasharray="1"
            className="draw-loop animate-draw"
          />
          <path d="M70 194 h16 v16" fill="none" stroke="#1a1b2e" strokeWidth="2" />
          <text x="44" y="150" fontSize="16" fill="#4338ca" fontWeight="600">
            a
          </text>
          <text x="150" y="232" fontSize="16" fill="#4338ca" fontWeight="600">
            b
          </text>
          <text x="168" y="136" fontSize="16" fill="#4f46e5" fontWeight="600">
            c
          </text>
          {/* the formula, written by the student */}
          <text
            x="262"
            y="78"
            fontSize="22"
            fill="#4f46e5"
            fontStyle="italic"
            fontFamily="var(--font-fraunces), Georgia, serif"
          >
            a² + b² = c²
          </text>
          {/* sticky note */}
          <g transform="translate(280 130) rotate(3)">
            <rect width="92" height="72" rx="6" fill="#fff6d6" />
            <rect width="92" height="6" rx="3" fill="#f2c14e" />
            <text x="10" y="30" fontSize="11" fill="#33354b">
              Try a = 3, b = 4
            </text>
            <text x="10" y="48" fontSize="11" fill="#6b6d82">
              so c = ?
            </text>
          </g>
        </svg>

        <MockCursor
          name="Ms. Weber"
          color="#4f46e5"
          className="left-[22%] top-[22%] motion-safe:animate-cursor-a"
        />
        <MockCursor
          name="Sam"
          color="#f97362"
          className="left-[64%] top-[48%] motion-safe:animate-cursor-b"
        />

        {/* Toolbar */}
        <div className="absolute left-3 top-1/2 flex -translate-y-1/2 flex-col gap-1 rounded-card border border-line bg-paper/95 p-1 shadow-card">
          {TOOLS.map(({ Icon, label, active }) => (
            <span
              key={label}
              className={`grid h-8 w-8 place-items-center rounded-lg ${active ? 'bg-primary text-white' : 'text-ink-soft'}`}
              title={label}
            >
              <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
            </span>
          ))}
        </div>
      </div>

      {/* Timeline */}
      <div className="flex items-center gap-3 border-t border-line bg-paper px-4 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-coral text-ink">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
        <span className="font-mono text-12 tabular-nums text-ink-muted">12:40</span>
        <div className="relative h-1.5 flex-1 rounded-pill bg-stone-200">
          <div className="absolute inset-y-0 left-0 w-[62%] rounded-pill bg-primary" />
          {[18, 34, 47, 80].map((x) => (
            <span
              key={x}
              className="absolute top-1/2 h-2.5 w-0.5 -translate-y-1/2 rounded bg-stone-400"
              style={{ left: `${x}%` }}
            />
          ))}
          <span className="absolute left-[62%] top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary shadow-xs motion-safe:animate-thumb-pulse" />
        </div>
        <span className="font-mono text-12 tabular-nums text-ink-muted">20:15</span>
      </div>
    </figure>
  );
}
