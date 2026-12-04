'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * A pretend lesson: each stroke has who drew it, when it starts and how long it took
 * (in seconds of a 60-second clip). The showcase draws each one up to the slider time.
 */
const STROKES = [
  { who: 'Tutor', color: '#1a1b2e', at: 0, len: 6, d: 'M60 200 C 120 200, 220 200, 320 200' },
  { who: 'Tutor', color: '#1a1b2e', at: 6, len: 5, d: 'M80 210 C 80 150, 80 90, 80 40' },
  {
    who: 'Tutor',
    color: '#4f46e5',
    at: 13,
    len: 10,
    d: 'M80 190 C 120 180, 150 120, 190 110 S 260 60, 300 50',
  },
  { who: 'Student', color: '#f97362', at: 26, len: 6, d: 'M190 110 L 190 200' },
  { who: 'Student', color: '#f97362', at: 33, len: 5, d: 'M80 110 L 190 110' },
  {
    who: 'Tutor',
    color: '#1f6b4a',
    at: 42,
    len: 8,
    d: 'M210 92 c 10 -12 24 -12 24 0 c 0 12 -18 12 -16 0 M244 86 h 14 M251 79 v 14 M266 92 c 6 -16 20 -12 18 2',
  },
  { who: 'Student', color: '#f97362', at: 52, len: 6, d: 'M175 125 a 16 16 0 1 0 30 0' },
];
const DURATION = 60;
const SPEEDS = [1, 2, 4];

function fmt(s) {
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** The interactive replay demo on the landing page. */
export default function ReplayShowcase() {
  const [time, setTime] = useState(38);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const last = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let frame;
    last.current = performance.now();
    const tick = (now) => {
      const dt = ((now - last.current) / 1000) * speed;
      last.current = now;
      setTime((t) => {
        const next = Math.min(DURATION, t + dt);
        if (next >= DURATION) setPlaying(false);
        return next;
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed]);

  const drawn = STROKES.filter((s) => time >= s.at).length;
  const current = STROKES[Math.max(0, drawn - 1)];

  return (
    <div className="overflow-hidden rounded-[20px] border border-line bg-paper shadow-lift">
      <div className="paper-dots relative aspect-[16/10]">
        <svg viewBox="0 0 380 240" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {STROKES.map((s, i) => {
            const p = Math.max(0, Math.min(1, (time - s.at) / s.len));
            return (
              <path
                key={i}
                d={s.d}
                fill="none"
                stroke={s.color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={1 - p}
              />
            );
          })}
        </svg>
        <div className="absolute left-4 top-4 rounded-pill bg-ink/85 px-3 py-1 text-12 font-medium text-white">
          {drawn === 0
            ? 'The board is blank at 0:00'
            : `Stroke ${drawn} of ${STROKES.length} · ${current.who}`}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-4 sm:flex-nowrap sm:px-6">
        <button
          type="button"
          onClick={() => {
            if (time >= DURATION) setTime(0);
            setPlaying((p) => !p || time >= DURATION);
          }}
          aria-label={playing ? 'Pause demo replay' : 'Play demo replay'}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-coral text-ink shadow-coral transition hover:bg-coral-hover"
        >
          {playing ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>
        <span className="w-10 shrink-0 text-right font-mono text-12 tabular-nums text-ink-muted">
          {fmt(time)}
        </span>
        <div className="relative order-last w-full sm:order-none sm:flex-1">
          {/* stroke markers */}
          <div className="pointer-events-none absolute inset-x-0 top-1/2 h-0" aria-hidden="true">
            {STROKES.map((s, i) => (
              <span
                key={i}
                className="absolute h-3 w-0.5 -translate-y-1/2 rounded bg-stone-400"
                style={{ left: `${(s.at / DURATION) * 100}%` }}
              />
            ))}
          </div>
          <input
            type="range"
            min={0}
            max={DURATION}
            step={0.1}
            value={time}
            onChange={(e) => {
              setPlaying(false);
              setTime(Number(e.target.value));
            }}
            aria-label="Demo replay position"
            aria-valuetext={`${fmt(time)} of ${fmt(DURATION)}`}
            className="replay-range relative w-full"
            style={{ '--progress': `${(time / DURATION) * 100}%` }}
          />
        </div>
        <span className="w-10 shrink-0 font-mono text-12 tabular-nums text-ink-muted">
          {fmt(DURATION)}
        </span>
        <div
          className="flex shrink-0 rounded-control bg-stone-100 p-1"
          role="group"
          aria-label="Speed"
        >
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              aria-pressed={speed === s}
              className={`rounded-lg px-2.5 py-1 text-12 font-semibold transition ${
                speed === s ? 'bg-paper text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
