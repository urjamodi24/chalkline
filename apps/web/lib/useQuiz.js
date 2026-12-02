'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { isValidQuestion, randomId } from '@chalkline/shared';
import { SYNC_URL } from './useRoom';
import { accessToken, useAuth } from './auth';

/** A new question of each type, ready to edit. */
export function blankQuestion(type) {
  const id = randomId(10);
  switch (type) {
    case 'mcq':
      return { id, type, prompt: '', options: ['', ''], answer: 0 };
    case 'truefalse':
      return { id, type, prompt: '', answer: true };
    case 'gap':
      return { id, type, prompt: '', answer: '', alternatives: [] };
    case 'match':
      return {
        id,
        type,
        prompt: 'Match the pairs',
        pairs: [
          ['', ''],
          ['', ''],
        ],
      };
    default:
      throw new Error(`unknown question type ${type}`);
  }
}

/**
 * A quiz, shared by link and edited live, like a deck.
 * Its Yjs document lives in the sync room `quiz-<id>`:
 * - `meta`: title, ignoreCase, ignoreAccents, dueAt (ms, for homework)
 * - `questions`: question id -> { ...question, order }
 * @param {string} quizId
 */
export function useQuiz(quizId) {
  const [quiz, setQuiz] = useState(null);
  const [meta, setMeta] = useState({});
  const [questionMap, setQuestionMap] = useState({});
  const [synced, setSynced] = useState(false);
  const [denied, setDenied] = useState(false);
  const { status } = useAuth();
  const authReady = status !== 'loading';

  useEffect(() => {
    if (!authReady) return;
    const doc = new Y.Doc();
    const metaMap = doc.getMap('meta');
    const questions = doc.getMap('questions');
    const provider = new WebsocketProvider(SYNC_URL, `quiz-${quizId}`, doc, {
      params: {
        get token() {
          return accessToken() || '';
        },
      },
    });
    const onMeta = () => setMeta(metaMap.toJSON());
    const onQuestions = () => setQuestionMap(questions.toJSON());
    metaMap.observe(onMeta);
    questions.observe(onQuestions);
    provider.on('sync', (s) => setSynced(s));
    provider.on('closed', ({ code }) => code === 4403 && setDenied(true));
    onMeta();
    onQuestions();
    // The quiz is created by this effect, so this is where render learns about it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuiz({ doc, metaMap, questions });
    return () => {
      provider.destroy();
      doc.destroy();
      setQuiz(null);
      setSynced(false);
    };
  }, [quizId, authReady]);

  /** Questions in order, including unfinished ones (for the builder). */
  const allQuestions = useMemo(
    () =>
      Object.values(questionMap)
        .filter((q) => q && q.id && q.type)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [questionMap],
  );
  /** Only questions complete enough to ask. */
  const questions = useMemo(() => allQuestions.filter(isValidQuestion), [allQuestions]);

  const setMetaField = useCallback((key, value) => quiz?.metaMap.set(key, value), [quiz]);

  const addQuestion = useCallback(
    (type) => {
      if (!quiz) return;
      const q = blankQuestion(type);
      const last = Math.max(0, ...[...quiz.questions.values()].map((x) => x.order ?? 0));
      quiz.questions.set(q.id, { ...q, order: last + 1 });
      return q.id;
    },
    [quiz],
  );

  const updateQuestion = useCallback(
    (id, fields) => {
      const current = quiz?.questions.get(id);
      if (current) quiz.questions.set(id, { ...current, ...fields });
    },
    [quiz],
  );

  const deleteQuestion = useCallback((id) => quiz?.questions.delete(id), [quiz]);

  /** Swaps a question with its neighbour above (-1) or below (+1). */
  const moveQuestion = useCallback(
    (id, direction) => {
      const i = allQuestions.findIndex((q) => q.id === id);
      const other = allQuestions[i + direction];
      if (!quiz || i < 0 || !other) return;
      quiz.doc.transact(() => {
        quiz.questions.set(id, { ...allQuestions[i], order: other.order });
        quiz.questions.set(other.id, { ...other, order: allQuestions[i].order });
      });
    },
    [quiz, allQuestions],
  );

  return {
    ready: !!quiz && synced,
    denied,
    title: meta.title || '',
    settings: {
      ignoreCase: meta.ignoreCase ?? true,
      ignoreAccents: meta.ignoreAccents ?? false,
      dueAt: meta.dueAt ?? null,
    },
    allQuestions,
    questions,
    setMetaField,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    moveQuestion,
  };
}
