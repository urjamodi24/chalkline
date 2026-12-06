'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Flame, LayoutTemplate, Lock, Share2, Target, Trophy } from 'lucide-react';
import {
  currentStreak,
  goalProgress,
  lastSevenDays,
  localDay,
  longestStreak,
} from '@chalkline/shared';
import { useAuth } from '@/lib/auth';
import { useActivity, useGoal } from '@/lib/activity';
import { useNow } from '@/lib/useNow';
import { listMyResults } from '@/lib/results';
import PageLoader from './Loader';
import { listMyEntries, listSharedWithMe, listStudentResults, setShared } from '@/lib/journal';

function Card({ title, children, className = '', testId }) {
  return (
    <section
      className={`min-w-0 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm ${className}`}
      data-testid={testId}
    >
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-400">{title}</h2>
      {children}
    </section>
  );
}

function GoalRing({ progress }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 88 88" className="h-24 w-24 -rotate-90" aria-hidden="true">
      <circle cx="44" cy="44" r={r} fill="none" stroke="#e7e5e4" strokeWidth="9" />
      <circle
        cx="44"
        cy="44"
        r={r}
        fill="none"
        stroke={progress >= 1 ? '#10b981' : '#4f46e5'}
        strokeWidth="9"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - progress)}
        className="transition-all"
      />
    </svg>
  );
}

function WeekChart({ week, unit, goal, today }) {
  const values = week.map((d) => (unit === 'minutes' ? d.minutes : d.cards));
  const max = Math.max(goal, ...values, 1);
  return (
    <div>
      <div className="flex h-36 items-end gap-2" data-testid="week-chart">
        {week.map((d, i) => {
          const v = values[i];
          const label = new Date(`${d.day}T12:00:00Z`).toLocaleDateString(undefined, {
            weekday: 'short',
            timeZone: 'UTC',
          });
          return (
            <div key={d.day} className="flex flex-1 flex-col items-center gap-1">
              <span className="font-mono text-[11px] tabular-nums text-stone-500">{v || ''}</span>
              <div
                className={`w-full rounded-t-lg ${v >= goal ? 'bg-emerald-400' : v ? 'bg-indigo-400' : 'bg-stone-100'}`}
                style={{ height: `${Math.max(4, (v / max) * 100)}px` }}
                title={`${d.day}: ${v} ${unit}`}
              />
              <span
                className={`text-xs ${d.day === today ? 'font-semibold text-stone-900' : 'text-stone-500'}`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-stone-500">
        Green days met the goal of {goal} {unit}.
      </p>
    </div>
  );
}

function Confidence({ n }) {
  return (
    <span className="font-mono text-xs text-amber-600" aria-label={`Confidence ${n} of 5`}>
      {'●'.repeat(n)}
      <span className="text-stone-300">{'●'.repeat(5 - n)}</span>
    </span>
  );
}

function Entry({ e, onToggleShare }) {
  return (
    <li className="rounded-2xl border border-stone-100 bg-stone-50 p-3" data-testid="journal-entry">
      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-stone-500">
        <span>
          {e.author ? `${e.author} · ` : ''}
          {new Date(e.createdAt).toLocaleDateString()}
        </span>
        <Confidence n={e.confidence} />
      </div>
      {e.learned && (
        <p className="text-sm text-stone-800">
          <strong>Learned:</strong> {e.learned}
        </p>
      )}
      {e.hard && (
        <p className="text-sm text-stone-800">
          <strong>Hard:</strong> {e.hard}
        </p>
      )}
      {e.next && (
        <p className="text-sm text-stone-800">
          <strong>Next:</strong> {e.next}
        </p>
      )}
      {onToggleShare && (
        <button
          type="button"
          onClick={onToggleShare}
          data-testid="toggle-share"
          className="mt-2 flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
        >
          {e.shared ? <Share2 size={12} /> : <Lock size={12} />}
          {e.shared ? 'Shared with your tutor · make private' : 'Private · share with your tutor'}
        </button>
      )}
    </li>
  );
}

/** Streak, daily goal, the week at a glance, quiz scores and the journal. */
export default function Dashboard() {
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const { activity, timeZone } = useActivity();
  const [goal, setGoal] = useGoal();
  const now = useNow();
  const [results, setResults] = useState(null);
  const [entries, setEntries] = useState(null);
  const [shared, setSharedEntries] = useState([]);
  const [studentResults, setStudentResults] = useState([]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (status === 'loading') return;
    let cancelled = false;
    Promise.all([
      listMyResults(userId),
      listMyEntries(userId),
      listSharedWithMe(userId),
      listStudentResults(userId),
    ]).then(([r, e, s, sr]) => {
      if (cancelled) return;
      setResults(r);
      setEntries(e);
      setSharedEntries(s);
      setStudentResults(sr);
    });
    return () => {
      cancelled = true;
    };
  }, [status, userId, version]);

  const today = now ? localDay(now, timeZone) : null;
  const studied = useMemo(
    () =>
      Object.entries(activity || {})
        .filter(([, a]) => a.cards > 0)
        .map(([day]) => day),
    [activity],
  );
  if (!today || activity === undefined) return null;

  const streak = currentStreak(studied, today);
  const best = longestStreak(studied);
  const progress = goalProgress(activity[today], goal.goal, goal.unit);
  const doneToday =
    goal.unit === 'minutes'
      ? Math.round((activity[today]?.seconds || 0) / 60)
      : activity[today]?.cards || 0;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-20 sm:px-6">
      <h1 className="pt-4 text-3xl font-semibold tracking-tight text-stone-900">Your progress</h1>
      <p className="mt-1 text-sm text-stone-500">
        Days are counted in your time zone ({timeZone}).
        {status === 'signedOut' && (
          <>
            {' '}
            <Link
              href="/login?next=/dashboard"
              className="font-medium text-indigo-600 hover:underline"
            >
              Sign in
            </Link>{' '}
            to keep it on every device.
          </>
        )}
      </p>

      <Link
        href="/templates"
        data-testid="dashboard-templates"
        className="mt-4 flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-sm text-indigo-900 hover:border-indigo-300"
      >
        <LayoutTemplate size={18} className="shrink-0 text-indigo-600" />
        <span>
          <b>Need something to study?</b> Open a ready-made quiz, flashcard deck or board from the
          templates, or copy one to make your own.
        </span>
      </Link>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Card title="Streak" testId="streak-card">
          <div className="flex items-center gap-3">
            <Flame className={streak ? 'text-coral' : 'text-stone-300'} size={40} />
            <div>
              <p className="text-4xl font-semibold text-stone-900" data-testid="streak">
                {streak} {streak === 1 ? 'day' : 'days'}
              </p>
              <p className="flex items-center gap-1 text-xs text-stone-500">
                <Trophy size={12} /> Best: {best} {best === 1 ? 'day' : 'days'}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-stone-500">
            {activity[today]?.cards ? 'You studied today.' : 'Study today to keep it going.'}
          </p>
        </Card>

        <Card title="Today's goal" testId="goal-card">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <GoalRing progress={progress} />
              <span className="absolute inset-0 grid place-items-center text-sm font-semibold text-stone-800">
                {Math.round(progress * 100)}%
              </span>
            </div>
            <div className="min-w-0 text-sm text-stone-600">
              <p data-testid="goal-today">
                <strong className="text-stone-900">{doneToday}</strong> of {goal.goal} {goal.unit}
              </p>
              <label className="mt-2 flex flex-wrap items-center gap-1.5">
                Goal
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={goal.goal}
                  onChange={(e) =>
                    setGoal({
                      ...goal,
                      goal: Math.max(1, Math.min(500, Number(e.target.value) || 1)),
                    })
                  }
                  aria-label="Daily goal"
                  className="w-16 rounded-lg border border-stone-200 px-2 py-1"
                />
                <select
                  value={goal.unit}
                  onChange={(e) => setGoal({ ...goal, unit: e.target.value })}
                  aria-label="Goal unit"
                  className="rounded-lg border border-stone-200 px-1 py-1"
                >
                  <option value="cards">cards</option>
                  <option value="minutes">minutes</option>
                </select>
              </label>
            </div>
          </div>
        </Card>

        <Card title="This week">
          <WeekChart
            week={lastSevenDays(activity, today)}
            unit={goal.unit}
            goal={goal.goal}
            today={today}
          />
        </Card>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card title="Quiz scores" testId="results-card">
          {results === null ? (
            <PageLoader label="Loading…" className="py-6" />
          ) : results.length === 0 ? (
            <p className="text-sm text-stone-500">No quizzes taken yet.</p>
          ) : (
            <ul className="grid gap-2">
              {results.slice(0, 10).map((r, i) => (
                <li key={i} className="flex items-center gap-3 text-sm" data-testid="result-row">
                  <span className="flex-1 truncate text-stone-800">
                    {r.title}{' '}
                    <span className="text-xs text-stone-400">
                      {r.mode === 'live' ? 'live' : 'homework'}
                      {r.dueAt && r.submittedAt > r.dueAt ? ' · late' : ''}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-stone-600">
                    {r.score}/{r.total}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Journal" testId="journal-card">
          {entries === null ? (
            <PageLoader label="Loading…" className="py-6" />
          ) : entries.length === 0 ? (
            <p className="text-sm text-stone-500">
              After a study session, write a few lines about how it went. Entries are private unless
              you share them.
            </p>
          ) : (
            <ul className="grid gap-2">
              {entries.slice(0, 8).map((e) => (
                <Entry
                  key={e.id}
                  e={e}
                  onToggleShare={
                    userId && e.roomId
                      ? async () => {
                          await setShared(e.id, !e.shared);
                          setVersion((v) => v + 1);
                        }
                      : null
                  }
                />
              ))}
            </ul>
          )}
        </Card>
      </div>

      {userId && (studentResults.length > 0 || shared.length > 0) && (
        <>
          <h2 className="mt-10 flex items-center gap-2 text-xl font-semibold text-stone-900">
            <Target size={20} /> Your students
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Card title="Their quiz scores" testId="student-results">
              {studentResults.length === 0 ? (
                <p className="text-sm text-stone-500">No results on your quizzes yet.</p>
              ) : (
                <ul className="grid gap-2">
                  {studentResults.slice(0, 15).map((r, i) => (
                    <li key={i}>
                      <Link
                        href={`/q/${r.quizId}/results`}
                        className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1 text-sm hover:bg-stone-50"
                        title="See their answers"
                        data-testid="student-result-row"
                      >
                        <span className="w-24 truncate font-medium text-stone-800">{r.author}</span>
                        <span className="flex-1 truncate text-stone-600">{r.title}</span>
                        <span className="font-mono tabular-nums text-stone-600">
                          {r.score}/{r.total}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="Journal entries shared with you" testId="shared-journal">
              {shared.length === 0 ? (
                <p className="text-sm text-stone-500">Nothing shared yet.</p>
              ) : (
                <ul className="grid gap-2">
                  {shared.slice(0, 8).map((e) => (
                    <Entry key={e.id} e={e} />
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </main>
  );
}
