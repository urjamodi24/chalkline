'use client';

import { useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { gradeQuiz, normalize, optionText, shuffle } from '@chalkline/shared';
import Picture from '../Picture';
import QuestionInput from '../quiz/QuestionInput';

/** A repeatable random number source, so the server and browser shuffle the same way. */
function seeded(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The question as a student sees it, like the sync server's publicQuestion. */
function studentView(q) {
  if (q.type === 'match') {
    return {
      ...q,
      left: q.pairs.map((p) => p[0]),
      right: shuffle([...new Set(q.pairs.map((p) => p[1]))], seeded(`${q.id}:right`)),
    };
  }
  if (q.type === 'order') {
    let items = shuffle(q.items, seeded(`${q.id}:order`));
    if (items.every((t, i) => t === q.items[i])) items = [...items.slice(1), items[0]];
    return { ...q, items };
  }
  return q;
}

/** Students answer match questions with text; the grader wants the index of the right pair. */
function toGradable(q, shown, response) {
  if (q.type === 'order' && response === undefined) return shown.items;
  if (q.type === 'match' && response) {
    const out = {};
    q.pairs.forEach(([, right], i) => {
      if (response[i] !== undefined) out[i] = normalize(response[i]) === normalize(right) ? i : -1;
    });
    return out;
  }
  return response;
}

/** The right answer written out, shown after checking. */
export function answerText(q) {
  switch (q.type) {
    case 'mcq':
      return optionText(q.options[q.answer]) || `Option ${q.answer + 1}`;
    case 'truefalse':
      return q.answer ? 'True' : 'False';
    case 'gap':
      return q.answer;
    case 'match':
      return q.pairs.map(([a, b]) => `${a} → ${b}`).join(', ');
    case 'multi':
      return q.answers.map((i) => optionText(q.options[i]) || `Option ${i + 1}`).join(', ');
    case 'order':
      return q.items.join(', ');
    case 'number':
      return q.tolerance ? `${q.answer} (± ${q.tolerance})` : String(q.answer);
    default:
      return '';
  }
}

/** Try a template quiz as a student would, and mark it in the browser. */
export default function QuizPreview({ template }) {
  const { questions, settings } = template.content;
  const shown = useMemo(() => questions.map(studentView), [questions]);
  const [responses, setResponses] = useState({});
  const [result, setResult] = useState(null);

  const check = () => {
    const gradable = {};
    questions.forEach((q, i) => {
      gradable[q.id] = toGradable(q, shown[i], responses[q.id]);
    });
    setResult(gradeQuiz(questions, gradable, settings));
  };

  return (
    <div className="grid gap-4" data-testid="quiz-preview">
      {questions.map((q, i) => {
        const r = result?.results[q.id];
        return (
          <section
            key={q.id}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
            data-testid="preview-question"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">
              Question {i + 1}
            </p>
            <h3 className="mb-4 mt-1 text-lg font-semibold text-stone-900">{q.prompt}</h3>
            <Picture
              image={q.image}
              className="mb-4 max-h-72 max-w-full rounded-xl border border-stone-200"
            />
            <QuestionInput
              q={shown[i]}
              value={responses[q.id]}
              onChange={(v) => setResponses((all) => ({ ...all, [q.id]: v }))}
              disabled={!!result}
            />
            {r && (
              <p
                className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${
                  r.correct ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {r.correct ? <Check size={16} /> : <X size={16} />}
                {r.correct ? 'Right' : `Answer: ${answerText(q)}`}
              </p>
            )}
          </section>
        );
      })}

      <div className="flex flex-wrap items-center gap-3">
        {result ? (
          <>
            <p className="text-lg font-semibold text-stone-900" data-testid="preview-score">
              You scored {result.score} out of {result.total} ({result.percent}%)
            </p>
            <button
              type="button"
              onClick={() => {
                setResponses({});
                setResult(null);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              <RotateCcw size={16} /> Try again
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={check}
            data-testid="preview-check"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-500"
          >
            Check my answers
          </button>
        )}
      </div>
    </div>
  );
}
