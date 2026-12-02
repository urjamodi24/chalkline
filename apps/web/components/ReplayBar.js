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
      className="flex w-[min(720px,calc(100vw-2rem))] items-center gap-3 rounded-2xl border border-stone-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur"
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
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-stone-900 text-white"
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
      <span className="w-10 shrink-0 text-right font-mono text-xs tabular-nums text-stone-500">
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
        data-testid="replay-scrubber"
        className="h-1.5 flex-1 cursor-pointer accent-stone-900"
      />
      <span className="w-10 shrink-0 font-mono text-xs tabular-nums text-stone-500">
        {formatTime(end - start)}
      </span>
      <div className="flex shrink-0 rounded-lg bg-stone-100 p-0.5">
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSpeed(s)}
            aria-pressed={speed === s}
            className={`rounded-md px-2 py-1 text-xs font-medium ${speed === s ? 'bg-white shadow-sm' : 'text-stone-500'}`}
          >
            {s}x
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onExit}
        className="shrink-0 rounded-lg px-2 py-1 text-sm font-medium text-stone-600 hover:bg-stone-100"
        data-testid="replay-exit"
      >
        Back to live
      </button>
    </div>
  );
}
