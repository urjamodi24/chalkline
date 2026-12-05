'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, LayoutTemplate, Layers, PenTool } from 'lucide-react';
import { GALLERY, KIND_LABELS, templateSize } from '@/lib/gallery';
import BoardPreview from './BoardPreview';
import DuplicateButton from './DuplicateButton';

const TABS = [
  { id: 'all', label: 'All', Icon: LayoutTemplate },
  { id: 'quiz', label: 'Quizzes', Icon: ClipboardList },
  { id: 'deck', label: 'Flashcards', Icon: Layers },
  { id: 'board', label: 'Boards', Icon: PenTool },
];

/** A small picture of what is inside, for the gallery card. */
function Thumbnail({ t }) {
  if (t.kind === 'board') {
    return (
      <BoardPreview layout={t.content.board} label={`Preview of ${t.title}`} className="h-36" />
    );
  }
  if (t.kind === 'deck') {
    const [first] = t.content.cards;
    return (
      <div className="grid h-36 place-items-center bg-[#FAF8F5] px-6">
        <div className="relative w-full max-w-56">
          <div className="absolute inset-0 translate-x-2 translate-y-2 rounded-xl border border-stone-200 bg-white" />
          <div className="relative rounded-xl border border-stone-200 bg-white px-4 py-5 text-center shadow-sm">
            <p className="truncate font-semibold text-stone-900">{first.front}</p>
            <p className="mt-1 truncate text-xs text-stone-500">{first.back}</p>
          </div>
        </div>
      </div>
    );
  }
  const [first, second] = t.content.questions;
  return (
    <div className="grid h-36 content-center gap-2 bg-[#FAF8F5] px-5">
      {[first, second].map((q, i) => (
        <p
          key={q.id}
          className="truncate rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700 shadow-sm"
        >
          <span className="mr-1.5 font-semibold text-indigo-600">{i + 1}.</span>
          {q.prompt}
        </p>
      ))}
    </div>
  );
}

/** Every ready-made quiz, deck and board, with tabs by kind and a subject filter. */
export default function TemplateGallery({ initialKind = 'all' }) {
  const [kind, setKind] = useState(TABS.some((t) => t.id === initialKind) ? initialKind : 'all');
  const [subject, setSubject] = useState('all');
  const subjects = useMemo(() => [...new Set(GALLERY.map((t) => t.subject))].sort(), []);
  const shown = GALLERY.filter(
    (t) => (kind === 'all' || t.kind === kind) && (subject === 'all' || t.subject === subject),
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-6 pb-20">
      <div className="pt-6">
        <h1 className="text-3xl font-semibold tracking-tight text-stone-900">Templates</h1>
        <p className="mt-1 max-w-2xl text-stone-600">
          Ready-made quizzes, flashcards and boards. Try one out, see how it&apos;s built, or make
          your own copy to change.
        </p>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Kind of template">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={kind === id}
              onClick={() => setKind(id)}
              data-testid={`gallery-tab-${id}`}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium ${
                kind === id
                  ? 'bg-indigo-600 text-white'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          Subject
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            data-testid="gallery-subject"
            className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-800 outline-none focus:border-indigo-400"
          >
            <option value="all">All subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-stone-300 p-10 text-center text-stone-500">
          No templates match. Try another subject.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="gallery-list">
          {shown.map((t) => (
            <li
              key={t.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-indigo-300 hover:shadow"
              data-testid="gallery-item"
            >
              <Link href={`/templates/${t.id}`} className="flex flex-1 flex-col">
                <div className="border-b border-stone-100">
                  <Thumbnail t={t} />
                </div>
                <div className="flex-1 p-4">
                  <p className="text-xs font-medium text-indigo-600">
                    {KIND_LABELS[t.kind]} · {t.subject}
                    {templateSize(t) && <> · {templateSize(t)}</>}
                  </p>
                  <h2 className="mt-1 font-semibold text-stone-900">{t.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-stone-600">{t.description}</p>
                </div>
              </Link>
              <div className="flex items-center justify-between gap-2 px-4 pb-4">
                <Link
                  href={`/templates/${t.id}`}
                  className="text-sm font-medium text-stone-600 hover:text-indigo-600"
                >
                  Preview
                </Link>
                <DuplicateButton template={t} size="sm" />
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
