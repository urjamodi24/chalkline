'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  CheckSquare,
  Hash,
  Link2,
  Palette,
  ListChecks,
  ListOrdered,
  ListTodo,
  Plus,
  Radio,
  SplitSquareHorizontal,
  TextCursorInput,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAX_INLINE_TOTAL,
  inlineImageSize,
  isValidQuestion,
  optionImage,
  optionText,
  withOptionImage,
  withOptionText,
} from '@chalkline/shared';
import { useQuiz } from '@/lib/useQuiz';
import { useAuth } from '@/lib/auth';
import { SLOW_MESSAGE, useSlow } from '@/lib/useSlow';
import { useSavedRoom } from '@/lib/useSavedRoom';
import { updateRoom } from '@/lib/rooms';
import { takeSeed, templateQuestions } from '@/lib/templateSeed';
import { useMyItems } from '@/lib/localStore';
import { useBusy } from '../Loader';
import PrivateNotice from '../PrivateNotice';
import ImagePicker from '../ImagePicker';
import ThemePanel from '../theme/ThemePanel';
import HelpButton from '../HelpButton';
import { useFirstTour } from '@/lib/tour';

const TYPES = [
  { type: 'mcq', label: 'Multiple choice', Icon: ListChecks },
  { type: 'truefalse', label: 'True or false', Icon: CheckSquare },
  { type: 'gap', label: 'Fill the gap', Icon: TextCursorInput },
  { type: 'match', label: 'Match pairs', Icon: SplitSquareHorizontal },
  { type: 'multi', label: 'Choose all that apply', Icon: ListTodo },
  { type: 'order', label: 'Put in order', Icon: ListOrdered },
  { type: 'number', label: 'Number answer', Icon: Hash },
];

/** Example text for each type's question box. */
const PROMPTS = {
  mcq: 'e.g. Which planet is closest to the Sun?',
  truefalse: 'e.g. Water boils at 100 °C at sea level.',
  gap: 'e.g. The capital of France is ___.',
  match: 'e.g. Match each country to its capital',
  multi: 'e.g. Which of these are prime numbers?',
  order: 'e.g. Put these events in the order they happened',
  number: 'e.g. How many sides does a hexagon have?',
};
const OPTION_EXAMPLES = [
  'Mercury',
  'Venus',
  'Earth',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
];
const PAIR_EXAMPLES = [
  ['France', 'Paris'],
  ['Japan', 'Tokyo'],
  ['Kenya', 'Nairobi'],
  ['Canada', 'Ottawa'],
];

const input =
  'w-full rounded-lg border border-stone-200 bg-white px-3 py-2 outline-none focus:border-indigo-400';

/**
 * One option of a multiple-choice or choose-all question: its text, an optional picture, and
 * the tick and remove buttons passed in. The picture sits under the row once added.
 */
function OptionRow({ q, i, update, placeholder, inlineLeft, tick, remove }) {
  const opt = q.options[i];
  const image = optionImage(opt);
  const set = (next) => update({ options: q.options.map((o, j) => (j === i ? next : o)) });
  const picker = (
    <ImagePicker
      compact
      image={image}
      label={`picture for option ${i + 1}`}
      inlineLeft={inlineLeft}
      testId={`option-${i}-image`}
      onChange={(img) => set(withOptionImage(opt, img))}
    />
  );
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-2">
        {tick}
        <input
          value={optionText(opt)}
          onChange={(e) => set(withOptionText(opt, e.target.value))}
          placeholder={image ? `Option ${i + 1} text (optional)` : placeholder}
          aria-label={`Option ${i + 1}`}
          className={input}
        />
        {!image && picker}
        {remove}
      </div>
      {image && <div className="ml-10 max-w-56">{picker}</div>}
    </div>
  );
}

function McqEditor({ q, update, inlineLeft }) {
  return (
    <div className="grid gap-2">
      {q.options.map((opt, i) => (
        <OptionRow
          key={i}
          q={q}
          i={i}
          update={update}
          inlineLeft={inlineLeft}
          placeholder={`Option ${i + 1}, e.g. ${OPTION_EXAMPLES[i]}`}
          tick={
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
          }
          remove={
            q.options.length > 2 && (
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
            )
          }
        />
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
          placeholder="e.g. Paris"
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
          placeholder="optional, e.g. Paris, France"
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
            placeholder={`e.g. ${PAIR_EXAMPLES[i % 4][0]}`}
            aria-label={`Pair ${i + 1} left`}
            className={input}
          />
          <span className="text-stone-400">↔</span>
          <input
            value={p[1]}
            onChange={(e) => setPair(i, 1, e.target.value)}
            placeholder={`e.g. ${PAIR_EXAMPLES[i % 4][1]}`}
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

function MultiEditor({ q, update, inlineLeft }) {
  const answers = q.answers || [];
  const toggle = (i) =>
    update({
      answers: answers.includes(i)
        ? answers.filter((a) => a !== i)
        : [...answers, i].sort((a, b) => a - b),
    });
  const removeOption = (i) =>
    update({
      options: q.options.filter((_, j) => j !== i),
      answers: answers.filter((a) => a !== i).map((a) => (a > i ? a - 1 : a)),
    });
  return (
    <div className="grid gap-2">
      {q.options.map((opt, i) => (
        <OptionRow
          key={i}
          q={q}
          i={i}
          update={update}
          inlineLeft={inlineLeft}
          placeholder={`Option ${i + 1}, e.g. ${['2', '4', '7', '9', '11', '15', '17', '21'][i]}`}
          tick={
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-label={`Option ${i + 1} is right`}
              aria-pressed={answers.includes(i)}
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border ${
                answers.includes(i)
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-stone-300 text-transparent hover:border-emerald-400'
              }`}
            >
              <Check size={16} />
            </button>
          }
          remove={
            q.options.length > 2 && (
              <button
                type="button"
                aria-label={`Remove option ${i + 1}`}
                onClick={() => removeOption(i)}
                className="text-stone-400 hover:text-red-600"
              >
                <X size={16} />
              </button>
            )
          }
        />
      ))}
      {q.options.length < 8 && (
        <button
          type="button"
          onClick={() => update({ options: [...q.options, ''] })}
          className="justify-self-start text-sm font-medium text-indigo-600 hover:underline"
        >
          + Add option
        </button>
      )}
      <p className="text-xs text-stone-500">
        Tick every right answer. Wrong picks take marks away, so guessing them all scores 0.
      </p>
    </div>
  );
}

function OrderEditor({ q, update }) {
  const examples = ['Ancient Egypt', 'Roman Empire', 'Middle Ages', 'Renaissance'];
  return (
    <div className="grid gap-2">
      {q.items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-6 text-right text-sm font-semibold text-stone-400">{i + 1}.</span>
          <input
            value={item}
            onChange={(e) =>
              update({ items: q.items.map((t, j) => (j === i ? e.target.value : t)) })
            }
            placeholder={`e.g. ${examples[i % 4]}`}
            aria-label={`Item ${i + 1}`}
            className={input}
          />
          {q.items.length > 2 && (
            <button
              type="button"
              aria-label={`Remove item ${i + 1}`}
              onClick={() => update({ items: q.items.filter((_, j) => j !== i) })}
              className="text-stone-400 hover:text-red-600"
            >
              <X size={16} />
            </button>
          )}
        </div>
      ))}
      {q.items.length < 8 && (
        <button
          type="button"
          onClick={() => update({ items: [...q.items, ''] })}
          className="justify-self-start text-sm font-medium text-indigo-600 hover:underline"
        >
          + Add item
        </button>
      )}
      <p className="text-xs text-stone-500">
        Write them in the right order; students see them shuffled. Each item must be different.
      </p>
    </div>
  );
}

function NumberEditor({ q, update }) {
  const num = (v) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="text-xs font-medium text-stone-500">
        Answer
        <input
          defaultValue={q.answer ?? ''}
          onChange={(e) => {
            const n = num(e.target.value);
            update({ answer: Number.isFinite(n) ? n : null });
          }}
          inputMode="decimal"
          placeholder="e.g. 6"
          aria-label="Answer"
          className={`${input} mt-1`}
        />
      </label>
      <label className="text-xs font-medium text-stone-500">
        Also accept answers within ±
        <input
          defaultValue={q.tolerance || ''}
          onChange={(e) => {
            const n = num(e.target.value);
            update({ tolerance: Number.isFinite(n) && n > 0 ? n : 0 });
          }}
          inputMode="decimal"
          placeholder="0 (exact), or e.g. 0.5"
          aria-label="Tolerance"
          className={`${input} mt-1`}
        />
      </label>
      <p className="text-xs text-stone-500 sm:col-span-2">
        Students can type a decimal point or a decimal comma.
      </p>
    </div>
  );
}

const EDITORS = {
  mcq: McqEditor,
  truefalse: TrueFalseEditor,
  gap: GapEditor,
  match: MatchEditor,
  multi: MultiEditor,
  order: OrderEditor,
  number: NumberEditor,
};

function QuestionCard({ q, index, count, update, remove, move, inlineLeft }) {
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
        placeholder={PROMPTS[q.type] || 'Question'}
        aria-label="Question"
        rows={2}
        className={`${input} mb-3 resize-none font-medium`}
      />
      <div className="mb-3">
        <ImagePicker
          image={q.image}
          // No picture is a missing field, never null, so the question stays valid.
          onChange={(image) => update({ image: image || undefined })}
          label="picture for this question"
          inlineLeft={inlineLeft}
          testId="question-image"
        />
      </div>
      <Editor q={q} update={update} inlineLeft={inlineLeft} />
    </li>
  );
}

/**
 * Make and edit a quiz. Only the person who made it (and its owner, once saved to an
 * account) can open this page; students get the homework and live links, which never
 * show the answers.
 */
export default function QuizBuilder({ quizId }) {
  const quiz = useQuiz(quizId);
  const { status } = useAuth();
  const { saved, save } = useSavedRoom('quiz', quizId);
  const [saveError, setSaveError] = useState(null);
  const slow = useSlow(!quiz.ready && !quiz.denied && !quiz.invalid);
  const { remember } = useMyItems('quizzes');
  const [copied, setCopied] = useState('');
  const [customizing, setCustomizing] = useState(false);
  const { ready, title, settings, allQuestions, questions } = quiz;
  useBusy(!ready && !quiz.denied && !quiz.invalid);
  // Pictures kept inside the quiz count towards one total (see packages/shared/src/images.js).
  const inlineLeft = MAX_INLINE_TOTAL - inlineImageSize(allQuestions) - inlineImageSize(quiz.theme);

  // A copy of a template starts empty: fill it once it has synced (see lib/templateSeed.js).
  const { fillFromTemplate } = quiz;
  const empty = allQuestions.length === 0;
  useEffect(() => {
    if (!ready || !empty) return;
    const template = takeSeed(quizId, 'quiz');
    if (template) fillFromTemplate(template, templateQuestions(template));
  }, [ready, empty, quizId, fillFromTemplate]);

  useEffect(() => {
    if (ready) remember(quizId, title);
  }, [ready, quizId, title, remember]);

  useEffect(() => {
    if (!ready || !saved) return;
    const t = setTimeout(() => updateRoom(quizId, { title }), 800);
    return () => clearTimeout(t);
  }, [ready, saved, quizId, title]);

  // The first time someone opens a new, empty quiz.
  useFirstTour('quiz', ready && empty);

  if (quiz.invalid) return <PrivateNotice what="quiz" reason="invalid" />;
  if (quiz.denied) return <PrivateNotice what="quiz" reason="owner" quizId={quizId} />;

  const saveToAccount = async () => {
    setSaveError(null);
    const err = await save();
    if (err) setSaveError(err);
  };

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
    <main className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6">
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
        {ready
          ? `${questions.length} of ${allQuestions.length} questions ready`
          : slow
            ? SLOW_MESSAGE
            : 'Connecting…'}
      </p>
      {status === 'signedIn' && saved === false && (
        <p className="mt-2 flex flex-wrap items-center gap-2 px-2 text-sm text-stone-600">
          This quiz is only in this browser.
          <button
            type="button"
            onClick={saveToAccount}
            data-testid="save-quiz"
            className="font-medium text-indigo-600 hover:underline"
          >
            Save it to my quizzes
          </button>
          {saveError && <span className="text-red-600">{saveError}</span>}
        </p>
      )}

      <section className="mt-5 grid min-w-0 gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto]">
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-700">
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
            Ignore accents (é = e)
          </label>
          <label className="flex min-w-0 flex-wrap items-center gap-2">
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
              className="min-w-0 max-w-full rounded-lg border border-stone-200 px-2 py-1"
            />
          </label>
        </div>
        {/* Wraps on phones instead of running off the screen. */}
        <div className="flex flex-wrap gap-2 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setCustomizing(true)}
            data-testid="customize"
            className="flex h-10 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            <Palette size={17} /> Customize
          </button>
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
          <Link
            href={`/q/${quizId}/results`}
            data-testid="quiz-results-link"
            className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            <BarChart3 size={16} /> Results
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
            remove={() => {
              if (window.confirm(`Delete question ${i + 1}? This cannot be undone.`)) {
                quiz.deleteQuestion(q.id);
              }
            }}
            move={(d) => quiz.moveQuestion(q.id, d)}
            inlineLeft={inlineLeft}
          />
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap gap-2" data-tour="quiz-add">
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
      {customizing && (
        <ThemePanel
          kind="quiz"
          theme={quiz.theme}
          onChange={(t) => quiz.setMetaField('theme', t)}
          onClose={() => setCustomizing(false)}
          inlineLeft={inlineLeft}
        />
      )}
      <HelpButton tour="quiz" />
    </main>
  );
}
