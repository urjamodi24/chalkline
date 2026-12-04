'use client';

const SPEEDS = [1, 2, 4];

function formatTime(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/**
 * Play, pause, speed and a scrubber for replaying the lesson.
 * Times are in replay milliseconds (long pauses are already shortened).
 */
export default function ReplayBar({
  start,
  end,
  time,
  setTime,
  playing,
  setPlaying,
  speed,
  setSpeed,
  onExit,
}) {
  const atEnd = time >= end;
  return (
    <div
      className="flex w-[min(760px,calc(100vw-2rem))] items-center gap-3 rounded-card border border-line bg-paper/95 px-3 py-2 shadow-float backdrop-blur"
      data-testid="replay-bar"
    >
      <button
        type="button"
        onClick={() => {
          if (atEnd) setTime(start);
          setPlaying(!playing || atEnd);
        }}
        aria-label={playing ? 'Pause' : 'Play'}
        data-testid="replay-play"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-coral text-ink shadow-coral transition hover:bg-coral-hover"
      >
        {playing ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>
      <span className="w-10 shrink-0 text-right font-mono text-12 tabular-nums text-ink-muted">
        {formatTime(time - start)}
      </span>
      <input
        type="range"
        min={start}
        max={Math.max(end, start + 1)}
        step={10}
        value={time}
        onChange={(e) => {
          setPlaying(false);
          setTime(Number(e.target.value));
        }}
        aria-label="Replay position"
        aria-valuetext={`${formatTime(time - start)} of ${formatTime(end - start)}`}
        data-testid="replay-scrubber"
        className="replay-range min-w-0 flex-1"
        style={{ '--progress': `${end > start ? ((time - start) / (end - start)) * 100 : 0}%` }}
      />
      <span className="w-10 shrink-0 font-mono text-12 tabular-nums text-ink-muted">
        {formatTime(end - start)}
      </span>
      <div
        className="hidden shrink-0 rounded-control bg-stone-100 p-0.5 sm:flex"
        role="group"
        aria-label="Speed"
      >
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSpeed(s)}
            aria-pressed={speed === s}
            className={`rounded-lg px-2 py-1 text-12 font-semibold transition ${speed === s ? 'bg-paper text-ink shadow-xs' : 'text-ink-muted hover:text-ink'}`}
          >
            {s}x
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onExit}
        className="shrink-0 rounded-lg px-2 py-1 text-14 font-medium text-ink-soft hover:bg-stone-100 hover:text-ink"
        data-testid="replay-exit"
      >
        Back to live
      </button>
    </div>
  );
}
