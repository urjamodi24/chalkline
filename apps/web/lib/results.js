'use client';

import { supabase } from './supabase';

/**
 * Quiz results. Signed-in students' results go to the quiz_results table, where
 * row level security lets the student and the quiz's owner read them. Every result
 * is also kept in this browser, so guests see their own scores too.
 */

const LOCAL = 'chalkline:quiz-results';

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL) || '{}');
  } catch {
    return {};
  }
}

/**
 * @param {{ quizId: string, title: string, score: number, total: number, percent: number,
 *           responses: object, dueAt: number | null, mode: 'homework' | 'live' }} result
 * @param {string | null} userId
 */
export async function saveResult(result, userId) {
  const submittedAt = Date.now();
  const local = readLocal();
  local[result.quizId] = [{ ...result, submittedAt }, ...(local[result.quizId] || [])].slice(0, 20);
  localStorage.setItem(LOCAL, JSON.stringify(local));
  window.dispatchEvent(new Event('chalkline:store-change'));

  if (!userId || !supabase) return null;
  const { error } = await supabase.from('quiz_results').insert({
    quiz_id: result.quizId,
    quiz_title: result.title.slice(0, 120),
    score: result.score,
    total: result.total,
    responses: result.responses,
    mode: result.mode,
    due_at: result.dueAt ? new Date(result.dueAt).toISOString() : null,
  });
  return error?.message ?? null;
}

/**
 * This person's results, newest first: from the account when signed in, else from this browser.
 * @param {string | null} userId
 * @returns {Promise<{ quizId: string, title: string, score: number, total: number, percent: number, submittedAt: number, dueAt: number | null, mode: string }[]>}
 */
export async function listMyResults(userId) {
  if (userId && supabase) {
    const { data, error } = await supabase
      .from('quiz_results')
      .select('quiz_id, quiz_title, score, total, mode, due_at, submitted_at')
      .eq('user_id', userId)
      .order('submitted_at', { ascending: false })
      .limit(50);
    if (!error) {
      return data.map((r) => ({
        quizId: r.quiz_id,
        title: r.quiz_title,
        score: Number(r.score),
        total: r.total,
        percent: r.total ? Math.round((Number(r.score) / r.total) * 100) : 0,
        submittedAt: Date.parse(r.submitted_at),
        dueAt: r.due_at ? Date.parse(r.due_at) : null,
        mode: r.mode,
      }));
    }
  }
  return Object.values(readLocal())
    .flat()
    .sort((a, b) => b.submittedAt - a.submittedAt);
}
