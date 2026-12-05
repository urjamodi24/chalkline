'use client';

import { useMemo } from 'react';
import { Check, Lightbulb } from 'lucide-react';
import { optionImage, optionText } from '@chalkline/shared';
import Picture from '../Picture';
import { FONTS, PRESETS, normalizeTheme } from '@/lib/theme';
import ThemeScope from '../theme/ThemeScope';
import { layoutMarks } from './BoardPreview';

const QUESTION_TYPES = {
  mcq: 'Multiple choice',
  truefalse: 'True or false',
  gap: 'Fill the gap',
  match: 'Match pairs',
  multi: 'Choose all that apply',
  order: 'Put in order',
  number: 'Number answer',
};

const BOARD_TOOLS = {
  node: 'Mind map node',
  sticky: 'Sticky note',
  text: 'Text',
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  diamond: 'Diamond',
  arrow: 'Arrow',
  line: 'Line',
  pen: 'Pen stroke',
};

function Note({ children }) {
  return (
    <p
      className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
      data-testid="made-note"
    >
      <Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-500" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

function notesFor(template, target) {
  return template.howItsMade
    .filter((n) => n.target === target)
    .map((n, i) => <Note key={i}>{n.text}</Note>);
}

const label = 'text-xs font-semibold uppercase tracking-wide text-stone-400';

const BACKGROUNDS = {
  solid: () => 'one colour',
  gradient: () => 'a gradient',
  pattern: (bg) => `${bg.pattern === 'lines' ? 'ruled lines' : bg.pattern}`,
  image: () => 'a picture',
};

/** The template's look (theme): what it is made of, with a small sample. */
function ThemeSetup({ template }) {
  const t = normalizeTheme(template.theme);
  if (!t) return null;
  const font = FONTS.find((f) => f.id === t.font)?.label;
  const items = [
    ['Look', PRESETS[t.preset]?.label || 'Custom'],
    ['Background', BACKGROUNDS[t.background.type](t.background)],
    ['Font', font],
  ];
  return (
    <section
      className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
      data-testid="made-theme"
    >
      <p className={label}>The look</p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {items.map(([k, v]) => (
          <span key={k} className={`rounded-lg border px-3 py-1.5 ${plain}`}>
            {k}: <b>{v}</b>
          </span>
        ))}
        <span className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 ${plain}`}>
          Accent:
          <span
            className="h-3.5 w-3.5 rounded-full"
            style={{ background: t.accent }}
            aria-hidden="true"
          />
          <b>{t.accent}</b>
        </span>
      </div>
      <ThemeScope theme={t} className="mt-3 rounded-xl p-4" aria-hidden="true">
        <span className="block rounded-lg border border-stone-200 bg-white px-4 py-3 font-medium">
          Aa · How a {template.kind === 'quiz' ? 'question' : 'card'} looks
          <span className="ml-3 rounded-md bg-indigo-600 px-2 py-1 text-sm">Button</span>
        </span>
      </ThemeScope>
      <Note>
        A copy keeps this look. Change it with <b>Customize</b> in the{' '}
        {template.kind === 'quiz' ? 'quiz builder' : 'deck editor'}.
      </Note>
    </section>
  );
}
const right = 'border-emerald-300 bg-emerald-50 text-emerald-800';
const plain = 'border-stone-200 bg-white text-stone-700';

/** What the builder holds for one question: the answer and how it is marked. */
function QuestionSetup({ q }) {
  if (q.type === 'mcq' || q.type === 'multi') {
    const answers = q.type === 'mcq' ? [q.answer] : q.answers;
    return (
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {q.options.map((opt, i) => (
          <li
            key={i}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
              answers.includes(i) ? right : plain
            }`}
          >
            {answers.includes(i) && <Check size={14} aria-label="Right answer" />}
            <Picture image={optionImage(opt)} className="h-10 w-14 rounded" />
            {optionText(opt)}
          </li>
        ))}
      </ul>
    );
  }
  if (q.type === 'truefalse') {
    return (
      <p className="text-sm text-stone-700">
        Answer: <b>{q.answer ? 'True' : 'False'}</b>
      </p>
    );
  }
  if (q.type === 'gap') {
    return (
      <p className="text-sm text-stone-700">
        Answer: <b>{q.answer}</b>
        {q.alternatives?.length > 0 && <> · Also accepted: {q.alternatives.join(', ')}</>}
      </p>
    );
  }
  if (q.type === 'match') {
    return (
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left">
            <th className={`${label} pb-1 font-semibold`}>Left</th>
            <th className={`${label} pb-1 font-semibold`}>Pairs with</th>
          </tr>
        </thead>
        <tbody>
          {q.pairs.map(([a, b], i) => (
            <tr key={i} className="border-t border-stone-100">
              <td className="py-1.5 font-medium text-stone-800">{a}</td>
              <td className="py-1.5 text-stone-700">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  if (q.type === 'order') {
    return (
      <ol className="grid gap-1 text-sm text-stone-700">
        {q.items.map((item, i) => (
          <li key={i}>
            <span className="mr-2 font-semibold text-stone-400">{i + 1}</span>
            {item}
          </li>
        ))}
      </ol>
    );
  }
  if (q.type === 'number') {
    return (
      <p className="text-sm text-stone-700">
        Answer: <b>{q.answer}</b>
        {q.tolerance ? <> · Within {q.tolerance} still counts</> : <> · Must be exact</>}
      </p>
    );
  }
  return null;
}

function QuizSetup({ template }) {
  const { questions, settings } = template.content;
  return (
    <>
      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <p className={label}>Quiz settings</p>
        <ul className="mt-2 flex flex-wrap gap-2 text-sm">
          <li className={`rounded-lg border px-3 py-1.5 ${plain}`}>
            Ignore capitals: <b>{settings.ignoreCase ? 'on' : 'off'}</b>
          </li>
          <li className={`rounded-lg border px-3 py-1.5 ${plain}`}>
            Ignore accents: <b>{settings.ignoreAccents ? 'on' : 'off'}</b>
          </li>
        </ul>
        {notesFor(template, null)}
      </section>
      {questions.map((q, i) => (
        <section
          key={q.id}
          className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          data-testid="made-question"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className={label}>Question {i + 1}</span>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              {QUESTION_TYPES[q.type]}
            </span>
          </div>
          <h3 className="mb-3 mt-1 font-semibold text-stone-900">{q.prompt}</h3>
          <Picture
            image={q.image}
            className="mb-3 max-h-48 max-w-full rounded-xl border border-stone-200"
          />
          <QuestionSetup q={q} />
          {notesFor(template, q.id)}
        </section>
      ))}
    </>
  );
}

function DeckSetup({ template }) {
  return (
    <>
      {notesFor(template, null)}
      <ol className="grid gap-2">
        {template.content.cards.map((c, i) => (
          <li
            key={c.id}
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
            data-testid="made-card"
          >
            <div className="grid gap-3 sm:grid-cols-[2rem_1fr_1fr]">
              <span className="font-mono text-xs text-stone-400">{i + 1}</span>
              <div>
                <p className={label}>Front</p>
                <Picture image={c.frontImage} className="mt-1 max-h-20 max-w-full rounded-lg" />
                <p className="mt-0.5 font-medium text-stone-900">{c.front}</p>
              </div>
              <div>
                <p className={label}>Back</p>
                <Picture image={c.backImage} className="mt-1 max-h-20 max-w-full rounded-lg" />
                <p className="mt-0.5 text-stone-700">{c.back}</p>
              </div>
            </div>
            {notesFor(template, c.id)}
          </li>
        ))}
      </ol>
    </>
  );
}

function BoardSetup({ template }) {
  const marks = useMemo(() => layoutMarks(template.content.board), [template]);
  const byTool = useMemo(() => {
    const groups = new Map();
    for (const m of marks) {
      if (!groups.has(m.tool)) groups.set(m.tool, []);
      groups.get(m.tool).push(m);
    }
    return [...groups.entries()];
  }, [marks]);

  return (
    <>
      {notesFor(template, null)}
      <p className="text-sm text-stone-600">
        This board is made of {marks.length} pieces, all in one group:
      </p>
      {byTool.map(([tool, list]) => (
        <section
          key={tool}
          className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          data-testid="made-piece"
        >
          <p className="font-semibold text-stone-900">
            {BOARD_TOOLS[tool] || tool} × {list.length}
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {list.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-1 text-sm text-stone-700"
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ background: m.color }}
                  aria-hidden="true"
                />
                {m.text || (m.from || m.to ? 'joins two shapes' : 'no text')}
              </li>
            ))}
          </ul>
          {notesFor(template, tool)}
        </section>
      ))}
    </>
  );
}

/** "See how it's made": the template as its builder sees it, with notes on the key parts. */
export default function HowItsMade({ template }) {
  return (
    <div className="grid gap-4" data-testid="how-its-made">
      {template.kind === 'quiz' ? (
        <>
          <ThemeSetup template={template} />
          <QuizSetup template={template} />
        </>
      ) : template.kind === 'deck' ? (
        <>
          <ThemeSetup template={template} />
          <DeckSetup template={template} />
        </>
      ) : (
        <BoardSetup template={template} />
      )}
    </div>
  );
}
