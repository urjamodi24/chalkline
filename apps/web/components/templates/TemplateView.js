'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye, Wrench } from 'lucide-react';
import { KIND_LABELS, getTemplate, templateSize } from '@/lib/gallery';
import BoardPreview from './BoardPreview';
import DeckPreview from './DeckPreview';
import DuplicateButton from './DuplicateButton';
import HowItsMade from './HowItsMade';
import QuizPreview from './QuizPreview';
import ThemeScope from '../theme/ThemeScope';

/** One template: try it out, see how it is built, or copy it to edit. */
export default function TemplateView({ templateId }) {
  const template = getTemplate(templateId);
  const [mode, setMode] = useState('preview');
  const size = templateSize(template);
  const modeClass = (on) =>
    `flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      on ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600 hover:text-stone-900'
    }`;

  return (
    <main className="mx-auto w-full max-w-4xl px-6 pb-20">
      <Link
        href="/templates"
        className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-stone-600 hover:bg-stone-100"
      >
        <ArrowLeft size={16} /> All templates
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-indigo-600">
            {KIND_LABELS[template.kind]} · {template.subject} · {template.level}
            {size && <> · {size}</>}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900">
            {template.title}
          </h1>
          <p className="mt-2 text-stone-600">{template.description}</p>
        </div>
        <DuplicateButton template={template} />
      </div>

      <div
        className="mt-6 inline-flex rounded-xl bg-stone-100 p-1"
        role="group"
        aria-label="What to show"
      >
        <button
          type="button"
          onClick={() => setMode('preview')}
          aria-pressed={mode === 'preview'}
          data-testid="mode-preview"
          className={modeClass(mode === 'preview')}
        >
          <Eye size={16} /> Preview
        </button>
        <button
          type="button"
          onClick={() => setMode('made')}
          aria-pressed={mode === 'made'}
          data-testid="mode-made"
          className={modeClass(mode === 'made')}
        >
          <Wrench size={16} /> See how it&apos;s made
        </button>
      </div>

      <div className="mt-6">
        {mode === 'made' ? (
          <HowItsMade template={template} />
        ) : template.kind !== 'board' ? (
          // Shown in the template's own look, as students will see a copy.
          <ThemeScope
            theme={template.theme}
            className={template.theme ? 'rounded-3xl p-4 sm:p-6' : ''}
            data-testid="theme-scope"
          >
            {template.kind === 'quiz' ? (
              <QuizPreview template={template} />
            ) : (
              <DeckPreview template={template} />
            )}
          </ThemeScope>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-stone-200 shadow-sm">
            <BoardPreview
              layout={template.content.board}
              label={`Preview of the ${template.title} board`}
              className="h-[28rem]"
            />
          </div>
        )}
      </div>
    </main>
  );
}
