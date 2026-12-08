'use client';

import { supabase } from './supabase';
import { readJson, scopedKey, writeJson } from './localStore';
import { pageRows } from './journal';
import { pageOf } from './paging';

/**
 * Quiz results. The sync server marks quizzes and saves signed-in students' results to the
 * quiz_results table, where row level security lets the student and the quiz's owner read
 * them. Browsers cannot write that table, so nobody can choose their own score.
 * Every result is also kept in this browser (per account, or for the guest), so guests see
 * their own scores too.
 */

const localKey = (userId) => scopedKey('quiz-results', userId);

/**
 * Keeps a marked result in this browser for the progress page.
 * @param {{ quizId: string, title: string, score: number, total: number, percent: number,
 *           dueAt: number | null, mode: 'homework' | 'live' }} result
 * @param {string | null} userId
 */
export function saveResult(result, userId) {
  const key = localKey(userId);
  const local = readJson(key, {});
  local[result.quizId] = [
    { ...result, submittedAt: Date.now() },
    ...(local[result.quizId] || []),
  ].slice(0, 20);
  writeJson(key, local);
}

/**
 * This person's results, newest first: from the account when signed in, else from this browser.
 * @param {string | null} userId
 * @returns {Promise<{ items: { id: string, quizId: string, title: string, score: number, total: number, percent: number, submittedAt: number, dueAt: number | null, mode: string }[], more: boolean }>}
 */
export async function listMyResults(userId, { offset = 0, limit = 10 } = {}) {
  if (userId && supabase) {
    const { rows, more, error } = await pageRows(
      supabase
        .from('quiz_results')
        .select('id, quiz_id, quiz_title, score, total, mode, due_at, submitted_at')
        .eq('user_id', userId)
        .order('submitted_at', { ascending: false })
        .order('id'),
      offset,
      limit,
    );
    if (!error) {
      const items = rows.map((r) => ({
        id: r.id,
        quizId: r.quiz_id,
        title: r.quiz_title,
        score: Number(r.score),
        total: r.total,
        percent: r.total ? Math.round((Number(r.score) / r.total) * 100) : 0,
        submittedAt: Date.parse(r.submitted_at),
        dueAt: r.due_at ? Date.parse(r.due_at) : null,
        mode: r.mode,
      }));
      return { items, more };
    }
  }
  const local = Object.values(readJson(localKey(userId || null), {}))
    .flat()
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .map((r) => ({ ...r, id: `${r.quizId}:${r.submittedAt}` }));
  return pageOf(local, offset, limit);
}
