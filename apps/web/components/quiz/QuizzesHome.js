'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardList, Plus } from 'lucide-react';
import { randomId } from '@chalkline/shared';
import { useMyItems } from '@/lib/localStore';
import { useAuth } from '@/lib/auth';
import { createRoom, listMyRooms } from '@/lib/rooms';

/** Lists the quizzes this person has made or opened, and starts new ones. */
export default function QuizzesHome() {
  const router = useRouter();
  const { items: localQuizzes } = useMyItems('quizzes');
  const { status, user } = useAuth();
  const userId = status === 'signedIn' ? user.id : null;
  const [accountQuizzes, setAccountQuizzes] = useState([]);

  useEffect(() => {
    if (!userId) return;
    listMyRooms('quiz', userId).then(({ data }) => data && setAccountQuizzes(data));
  }, [userId]);

  const quizzes = useMemo(() => {
    if (localQuizzes === undefined) return undefined;
    const fromAccount = (userId ? accountQuizzes : []).map((r) => ({
      id: r.id,
      title: r.title,
      openedAt: Date.parse(r.updated_at),
    }));
    const seen = new Set(fromAccount.map((q) => q.id));
    return [...fromAccount, ...localQuizzes.filter((q) => !seen.has(q.id))].sort(
      (a, b) => b.openedAt - a.openedAt,
    );
  }, [localQuizzes, accountQuizzes, userId]);

  const newQuiz = async () => {
    const id = randomId(10);
    if (userId) await createRoom('quiz', id);
    router.push(`/q/${id}`);
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-6">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">Quizzes</h1>
          <p className="mt-1 text-stone-600">
            Build a quiz, run it live in a lesson, or send it as homework with a due date.
          </p>
        </div>
        <button
          type="button"
          onClick={newQuiz}
          data-testid="new-quiz"
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-semibold text-white shadow-[0_4px_14px_-4px_rgba(79,70,229,0.6)] hover:bg-indigo-500"
        >
          <Plus size={18} /> New quiz
        </button>
      </div>

      {quizzes === undefined ? null : quizzes.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500">
          <ClipboardList className="mx-auto mb-3 text-stone-400" />
          No quizzes yet.
        </div>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {quizzes.map((q) => (
            <li key={q.id}>
              <Link
                href={`/q/${q.id}`}
                className="block rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
              >
                <span className="block font-semibold text-stone-900">
                  {q.title || 'Untitled quiz'}
                </span>
                <span className="mt-1 block text-sm text-stone-500">
                  Opened {new Date(q.openedAt).toLocaleDateString()}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
