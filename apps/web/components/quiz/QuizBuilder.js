'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Link2,
  ListChecks,
  Plus,
  Radio,
  SplitSquareHorizontal,
  TextCursorInput,
  Trash2,
  X,
} from 'lucide-react';
import { isValidQuestion } from '@chalkline/shared';
import { useQuiz } from '@/lib/useQuiz';
import { useSavedRoom } from '@/lib/useSavedRoom';
import { updateRoom } from '@/lib/rooms';
import { useMyItems } from '@/lib/localStore';
import PrivateNotice from '../PrivateNotice';

const TYPES = [
  { type: 'mcq', label: 'Multiple choice', Icon: ListChecks },
  { type: 'truefalse', label: 'True or false', Icon: CheckSquare },
  { type: 'gap', label: 'Fill the gap', Icon: TextCursorInput },
  { type: 'match', label: 'Match pairs', Icon: SplitSquareHorizontal },
];

const input =
  'w-full rounded-lg border border-stone-200 bg-white px-3 py-2 outline-none focus:border-indigo-400';

function McqEditor({ q, update }) {
  return (
    <div className="grid gap-2">
      {q.options.map((opt, i) => (
        <div key={i} className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => update({ answer: i })}
            aria-label={`Option ${i + 1} is the right answer`}
            aria-pressed={q.answer === i}
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${
              q.answer === i
                ? 'border-emerald-500 bg-emerald-500 text-white'
                : 'border-stone-300 text-transparent hover:border-emerald-400'
            }`}
          >
            <Check size={16} />
          </button>
          <input
            value={opt}
            onChange={(e) =>
              update({ options: q.options.map((o, j) => (j === i ? e.target.value : o)) })
            }
            placeholder={`Option ${i + 1}`}
            aria-label={`Option ${i + 1}`}
            className={input}
          />
          {q.options.length > 2 && (
            <button
              type="button"
              aria-label={`Remove option ${i + 1}`}
              onClick={() =>
                update({
                  options: q.options.filter((_, j) => j !== i),
                  answer: q.answer === i ? 0 : q.answer > i ? q.answer - 1 : q.answer,
                })
              }
              className="text-stone-400 hover:text-red-600"
            >
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      {q.options.length < 6 && (
        <button
          type="button"
          onClick={() => update({ options: [...q.options, ''] })}
          className="justify-self-start text-sm font-medium text-indigo-600 hover:underline"
        >
          + Add option
        </button>
      )}
      <p className="text-xs text-stone-500">Tick the right answer.</p>
    </div>
  );
}

function TrueFalseEditor({ q, update }) {
  return (
    <div className="flex gap-2">
      {[true, false].map((v) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => update({ answer: v })}
          aria-pressed={q.answer === v}
          className={`rounded-lg border px-4 py-2 text-sm font-medium ${
            q.answer === v
              ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
              : 'border-stone-200 hover:bg-stone-50'
          }`}
        >
          {v ? 'True' : 'False'}
        </button>
      ))}
      <p className="self-center text-xs text-stone-500">is the right answer</p>
    </div>
  );
}

function GapEditor({ q, update }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-xs font-medium text-stone-500">
        Answer
        <input
          value={q.answer}
          onChange={(e) => update({ answer: e.target.value })}
          placeholder="bin"
          aria-label="Answer"
          className={`${input} mt-1`}
        />
      </label>
      <label className="text-xs font-medium text-stone-500">
        Also accept (comma separated)
        <input
          value={(q.alternatives || []).join(', ')}
          onChange={(e) =>
            update({
              alternatives: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="optional"
          className={`${input} mt-1`}
        />
      </label>
      <p className="text-xs text-stone-500 sm:col-span-2">
        Write ___ in the question where the gap goes.
      </p>
    </div>
  );
}

function MatchEditor({ q, update }) {
  const setPair = (i, side, value) =>
    update({
      pairs: q.pairs.map((p, j) => (j === i ? (side ? [p[0], value] : [value, p[1]]) : p)),
    });
  return (
    <div className="grid gap-2">
      {q.pairs.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            value={p[0]}
            onChange={(e) => setPair(i, 0, e.target.value)}
            placeholder="Hund"
            aria-label={`Pair ${i + 1} left`}
            className={input}
          />
          <span className="text-stone-400">↔</span>
          <input
            value={p[1]}
            onChange={(e) => setPair(i, 1, e.target.value)}
            placeholder="dog"
            aria-label={`Pair ${i + 1} right`}
            className={input}
          />
          {q.pairs.length > 2 && (
            <button
              type="button"
              aria-label={`Remove pair ${i + 1}`}
              onClick={() => update({ pairs: q.pairs.filter((_, j) => j !== i) })}
              className="text-stone-400 hover:text-red-600"
            >
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      {q.pairs.length < 8 && (
        <button
          type="button"
          onClick={() => update({ pairs: [...q.pairs, ['', '']] })}
          className="justify-self-start text-sm font-medium text-indigo-600 hover:underline"
        >
          + Add pair
        </button>
      )}
      <p className="text-xs text-stone-500">Students see the right-hand side shuffled.</p>
    </div>
  );
}

const EDITORS = { mcq: McqEditor, truefalse: TrueFalseEditor, gap: GapEditor, match: MatchEditor };

function QuestionCard({ q, index, count, update, remove, move }) {
  const Editor = EDITORS[q.type];
  const label = TYPES.find((t) => t.type === q.type)?.label;
  const ok = isValidQuestion(q);
  return (
    <li
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
      data-testid="question-card"
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">
          {index + 1}. {label}
        </span>
        {!ok && (
          <span className="text-xs text-amber-600">Unfinished: students won&apos;t see it yet</span>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => move(-1)}
          disabled={index === 0}
          aria-label="Move up"
          className="rounded p-1 text-stone-400 hover:bg-stone-100 disabled:opacity-30"
        >
          <ArrowUp size={16} />
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          disabled={index === count - 1}
          aria-label="Move down"
          className="rounded p-1 text-stone-400 hover:bg-stone-100 disabled:opacity-30"
        >
          <ArrowDown size={16} />
        </button>
        <button
          type="button"
          onClick={remove}
          aria-label="Delete question"
          className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 size={16} />
        </button>
      </div>
      <textarea
        value={q.prompt}
        onChange={(e) => update({ prompt: e.target.value })}
        placeholder={q.type === 'gap' ? 'Ich ___ müde.' : 'Question'}
        aria-label="Question"
        rows={2}
        className={`${input} mb-3 resize-none font-medium`}
      />
      <Editor q={q} update={update} />
    </li>
  );
}

/** Make and edit a quiz. Everyone with the link sees edits live. */
export default function QuizBuilder({ quizId }) {
  const quiz = useQuiz(quizId);
  const { saved } = useSavedRoom('quiz', quizId);
  const { remember } = useMyItems('quizzes');
  const [copied, setCopied] = useState('');
  const { ready, title, settings, allQuestions, questions } = quiz;

  useEffect(() => {
    if (ready) remember(quizId, title);
  }, [ready, quizId, title, remember]);

  useEffect(() => {
    if (!ready || !saved) return;
    const t = setTimeout(() => updateRoom(quizId, { title }), 800);
    return () => clearTimeout(t);
  }, [ready, saved, quizId, title]);

  if (quiz.denied) return <PrivateNotice what="quiz" />;

  const copy = async (path, what) => {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link', url);
    }
    setCopied(what);
    setTimeout(() => setCopied(''), 1800);
  };

  const due = settings.dueAt ? new Date(settings.dueAt) : null;
  const dueValue = due
    ? new Date(due.getTime() - due.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : '';

  return (
    <main className="mx-auto w-full max-w-3xl px-6 pb-20">
      <input
        value={title}
        onChange={(e) => quiz.setMetaField('title', e.target.value.slice(0, 120))}
        placeholder="Untitled quiz"
        aria-label="Quiz title"
        data-testid="quiz-title"
        disabled={!ready}
        className="mt-4 w-full rounded-xl border border-transparent bg-transparent px-2 py-1 text-3xl font-semibold tracking-tight text-stone-900 outline-none placeholder:text-stone-300 hover:border-stone-200 focus:border-indigo-400"
      />
      <p className="px-2 text-sm text-stone-500" data-testid="question-count">
        {ready ? `${questions.length} of ${allQuestions.length} questions ready` : 'Connecting…'}
      </p>

      <section className="mt-5 grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.ignoreCase}
              onChange={(e) => quiz.setMetaField('ignoreCase', e.target.checked)}
              className="accent-indigo-600"
            />
            Ignore capital letters
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.ignoreAccents}
              onChange={(e) => quiz.setMetaField('ignoreAccents', e.target.checked)}
              className="accent-indigo-600"
            />
            Ignore accents (ü = u)
          </label>
          <label className="flex items-center gap-2">
            Homework due
            <input
              type="datetime-local"
              value={dueValue}
              onChange={(e) =>
                quiz.setMetaField(
                  'dueAt',
                  e.target.value ? new Date(e.target.value).getTime() : null,
                )
              }
              data-testid="due-input"
              className="rounded-lg border border-stone-200 px-2 py-1"
            />
          </label>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => copy(`/q/${quizId}/take`, 'homework')}
            disabled={!questions.length}
            data-testid="copy-homework"
            className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
          >
            <Link2 size={16} /> {copied === 'homework' ? 'Copied' : 'Homework link'}
          </button>
          <Link
            href={`/q/${quizId}/host`}
            data-testid="run-live"
            className={`flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500 ${
              questions.length ? '' : 'pointer-events-none opacity-40'
            }`}
          >
            <Radio size={16} /> Run live
          </Link>
        </div>
      </section>

      <ul className="mt-6 grid gap-3">
        {allQuestions.map((q, i) => (
          <QuestionCard
            key={q.id}
            q={q}
            index={i}
            count={allQuestions.length}
            update={(fields) => quiz.updateQuestion(q.id, fields)}
            remove={() => quiz.deleteQuestion(q.id)}
            move={(d) => quiz.moveQuestion(q.id, d)}
          />
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2">
        {TYPES.map(({ type, label, Icon }) => (
          <button
            key={type}
            type="button"
            onClick={() => quiz.addQuestion(type)}
            disabled={!ready}
            data-testid={`add-${type}`}
            className="flex items-center gap-2 rounded-xl border border-dashed border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:border-indigo-400 hover:text-indigo-700 disabled:opacity-40"
          >
            <Plus size={14} />
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>
    </main>
  );
}
