'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Flame, LayoutTemplate, NotebookPen, Target, Trophy } from 'lucide-react';
import {
  currentStreak,
  goalProgress,
  lastSevenDays,
  localDay,
  longestStreak,
} from '@chalkline/shared';
import { updateProfile, useAuth } from '@/lib/auth';
import { useActivity, useGoal } from '@/lib/activity';
import { useNow } from '@/lib/useNow';
import { listMyResults } from '@/lib/results';
import PageLoader from './Loader';
import { listMyEntries, listSharedWithMe, listStudentResults, setSharing } from '@/lib/journal';
import { listMyTutors, roomOwners } from '@/lib/tutors';
import JournalForm from './JournalForm';
import LoadMore from './LoadMore';
import { usePaged } from '@/lib/paging';
import TutorsCard from './TutorsCard';
import ShareChoice, { PRIVATE } from './ShareChoice';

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

function Entry({ e, share, isNew }) {
  return (
    <li
      className={`rounded-2xl border p-3 ${isNew ? 'border-coral/60 bg-coral/5' : 'border-stone-100 bg-stone-50'}`}
      data-testid="journal-entry"
      data-new={isNew || undefined}
    >
      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-stone-500">
        <span>
          {isNew && (
            <span className="mr-1.5 rounded-full bg-coral px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ink">
              New
            </span>
          )}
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
      {share && (
        <div className="mt-2 text-xs" data-testid="entry-share">
          <ShareChoice compact {...share} testId="entry-share-choice" />
        </div>
      )}
    </li>
  );
}

/** How many quiz scores, journal entries and results each card shows at first. */
const DASHBOARD_PAGE = 10;

/** Streak, daily goal, the week at a glance, quiz scores and the journal. */
export default function Dashboard() {
  const { status, user, profile } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const { activity, timeZone } = useActivity();
  const [goal, setGoal] = useGoal();
  const now = useNow();
  const [tutors, setTutors] = useState([]);
  const [tutorsVersion, setTutorsVersion] = useState(0);
  const [owners, setOwners] = useState({});
  const [writing, setWriting] = useState(false);
  // When this tutor last looked at shared entries, before this visit: newer ones are marked New.
  const [seenBefore, setSeenBefore] = useState(undefined);

  // Each list loads 10 at a time, with "Load more" (issue #9).
  const ready = status !== 'loading';
  const pager = (list) =>
    ready ? (offset) => list(userId, { offset, limit: DASHBOARD_PAGE }) : null;
  /* eslint-disable react-hooks/exhaustive-deps -- each pager depends only on who is signed in */
  const results = usePaged(useMemo(() => pager(listMyResults), [ready, userId]));
  const entries = usePaged(useMemo(() => pager(listMyEntries), [ready, userId]));
  const shared = usePaged(useMemo(() => pager(listSharedWithMe), [ready, userId]));
  const studentResults = usePaged(useMemo(() => pager(listStudentResults), [ready, userId]));
  /* eslint-enable react-hooks/exhaustive-deps */

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    listMyTutors(userId).then((t) => !cancelled && setTutors(t.list));
    return () => {
      cancelled = true;
    };
  }, [userId, tutorsVersion]);

  // Who made the decks and quizzes the loaded entries are about, for the share choice.
  const missingRooms = useMemo(
    () =>
      [...new Set((entries.items || []).map((e) => e.roomId))]
        .filter((id) => id && !(id in owners))
        .join(','),
    [entries.items, owners],
  );
  useEffect(() => {
    if (!userId || !missingRooms) return;
    const ids = missingRooms.split(',');
    roomOwners(ids).then((found) =>
      setOwners((o) => ({ ...o, ...Object.fromEntries(ids.map((id) => [id, null])), ...found })),
    );
  }, [userId, missingRooms]);

  // Opening Progress clears the tutor's "new entries" count (migration 0008 adds the column).
  const canMarkSeen = Boolean(userId && profile && 'journal_seen_at' in profile);
  useEffect(() => {
    if (!canMarkSeen || seenBefore !== undefined) return;
    const before = profile.journal_seen_at ? Date.parse(profile.journal_seen_at) : 0;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- remembered once per visit
    setSeenBefore(before);
    updateProfile({ journal_seen_at: new Date().toISOString() });
  }, [canMarkSeen, seenBefore, profile]);

  /** Who one of my entries can be shared with, and who it is shared with now. */
  const shareFor = (e) => {
    const targets = tutors.map((t) => ({
      key: `tutor:${t.id}`,
      name: t.name,
      sharedWith: t.id,
      why: 'tutor',
    }));
    const owner = owners[e.roomId];
    if (owner && owner.id !== userId && !tutors.some((t) => t.id === owner.id)) {
      targets.push({ key: 'owner', name: owner.name, sharedWith: null, why: 'owner' });
    }
    let value = PRIVATE;
    if (e.shared && e.sharedWith) value = `tutor:${e.sharedWith}`;
    else if (e.shared && owner && tutors.some((t) => t.id === owner.id)) {
      value = `tutor:${owner.id}`;
    } else if (e.shared) value = 'owner';
    // Shared with someone who is no longer an option (no longer a tutor, or a room this
    // account cannot see any more): keep showing it, so the student can make it private.
    if (value !== PRIVATE && !targets.some((t) => t.key === value)) {
      targets.push({
        key: value,
        name: e.sharedWith ? 'a former tutor' : 'whoever made it',
        sharedWith: e.sharedWith,
        why: e.sharedWith ? 'former' : 'owner',
      });
    }
    if (targets.length === 0) return null;
    return {
      value,
      targets,
      onChange: async (key) => {
        const target = targets.find((t) => t.key === key);
        const fields = { shared: Boolean(target), sharedWith: target?.sharedWith ?? null };
        const err = await setSharing(e.id, fields);
        if (err) entries.reload();
        else entries.setItems((list) => list.map((x) => (x.id === e.id ? { ...x, ...fields } : x)));
      },
    };
  };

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
          {results.items === null ? (
            <PageLoader label="Loading…" className="py-6" />
          ) : results.items.length === 0 ? (
            <p className="text-sm text-stone-500">No quizzes taken yet.</p>
          ) : (
            <ul className="grid gap-2">
              {results.items.map((r) => (
                <li key={r.id} className="flex items-center gap-3 text-sm" data-testid="result-row">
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
          <LoadMore
            shown={results.items?.length || 0}
            more={results.more}
            loading={results.loading}
            onClick={results.loadMore}
            testId="more-results"
          />
        </Card>

        <Card title="Journal" testId="journal-card">
          {writing ? (
            <div className="mb-3">
              <JournalForm
                about="day"
                onSaved={() => {
                  entries.reload();
                  setTimeout(() => setWriting(false), 2500);
                }}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setWriting(true)}
              data-testid="journal-write"
              className="mb-3 flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              <NotebookPen size={15} /> Write an entry
            </button>
          )}
          {entries.items === null ? (
            <PageLoader label="Loading…" className="py-6" />
          ) : entries.items.length === 0 ? (
            <p className="text-sm text-stone-500">
              Write a few lines about how your studying is going: after a study session, after a
              quiz, or here. Entries are private unless you share them.
            </p>
          ) : (
            <ul className="grid gap-2">
              {entries.items.map((e) => (
                <Entry key={e.id} e={e} share={userId ? shareFor(e) : null} />
              ))}
            </ul>
          )}
          <LoadMore
            shown={entries.items?.length || 0}
            more={entries.more}
            loading={entries.loading}
            onClick={entries.loadMore}
            testId="more-entries"
          />
        </Card>
      </div>

      {userId && (
        <Card title="Tutors" testId="tutors-card" className="mt-4">
          <TutorsCard
            userId={userId}
            onChange={() => {
              setTutorsVersion((v) => v + 1);
              shared.reload();
            }}
          />
        </Card>
      )}

      {userId && (studentResults.items?.length > 0 || shared.items?.length > 0) && (
        <>
          <h2 className="mt-10 flex items-center gap-2 text-xl font-semibold text-stone-900">
            <Target size={20} /> Your students
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Card title="Their quiz scores" testId="student-results">
              {studentResults.items.length === 0 ? (
                <p className="text-sm text-stone-500">No results on your quizzes yet.</p>
              ) : (
                <ul className="grid gap-2">
                  {studentResults.items.map((r) => (
                    <li key={r.id}>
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
              <LoadMore
                shown={studentResults.items.length}
                more={studentResults.more}
                loading={studentResults.loading}
                onClick={studentResults.loadMore}
                testId="more-student-results"
              />
            </Card>
            <Card title="Journal entries shared with you" testId="shared-journal">
              {shared.items.length === 0 ? (
                <p className="text-sm text-stone-500">Nothing shared yet.</p>
              ) : (
                <ul className="grid gap-2">
                  {shared.items.map((e) => (
                    <Entry
                      key={e.id}
                      e={e}
                      isNew={seenBefore !== undefined && e.createdAt > seenBefore}
                    />
                  ))}
                </ul>
              )}
              <LoadMore
                shown={shared.items.length}
                more={shared.more}
                loading={shared.loading}
                onClick={shared.loadMore}
                testId="more-shared"
              />
            </Card>
          </div>
        </>
      )}
    </main>
  );
}
