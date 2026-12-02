'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { gradeQuestion } from '@chalkline/shared';
import { supabase } from './supabase';

/**
 * A live quiz over Supabase Realtime: one tutor (host) and any number of students
 * on the channel `live-quiz-<quiz id>`.
 *
 * - Presence says who is in the room.
 * - The host broadcasts `state`: which question is showing, or that the quiz ended
 *   (with everyone's scores). It re-sends it whenever someone joins, so late joiners catch up.
 * - Students broadcast `answer` events; the host grades them as they arrive.
 *
 * Questions themselves come from the quiz's shared document, so only ids travel here.
 */

const channelName = (quizId) => `live-quiz-${quizId}`;
const LOBBY = { status: 'lobby', index: -1, scores: null };

/**
 * The tutor's side.
 * @param {string} quizId
 * @param {import('@chalkline/shared').Question[]} questions
 * @param {{ ignoreCase?: boolean, ignoreAccents?: boolean }} settings
 */
export function useLiveHost(quizId, questions, settings) {
  const [state, setStateRaw] = useState(LOBBY);
  const [students, setStudents] = useState([]);
  const [answers, setAnswers] = useState({}); // studentId -> questionId -> { response, correct, score }
  const [connected, setConnected] = useState(false);
  const channelRef = useRef(null);
  const stateRef = useRef(LOBBY);
  const gradingRef = useRef({ questions, settings });

  useEffect(() => {
    gradingRef.current = { questions, settings };
  }, [questions, settings]);

  const broadcastState = useCallback((s) => {
    channelRef.current?.send({ type: 'broadcast', event: 'state', payload: s });
  }, []);

  const setState = useCallback(
    (s) => {
      stateRef.current = s;
      setStateRaw(s);
      broadcastState(s);
    },
    [broadcastState],
  );

  useEffect(() => {
    if (!supabase) return;
    const channel = supabase.channel(channelName(quizId), {
      config: { broadcast: { self: false }, presence: { key: 'host' } },
    });
    channelRef.current = channel;

    channel.on('presence', { event: 'sync' }, () => {
      const list = Object.entries(channel.presenceState())
        .filter(([key]) => key !== 'host')
        .map(([key, metas]) => ({ id: key, ...metas[0] }));
      setStudents(list);
    });
    // Someone new joined: tell them where we are.
    channel.on('presence', { event: 'join' }, ({ key }) => {
      if (key !== 'host') broadcastState(stateRef.current);
    });
    channel.on('broadcast', { event: 'answer' }, ({ payload }) => {
      const { studentId, questionId, response } = payload || {};
      const q = gradingRef.current.questions.find((x) => x.id === questionId);
      if (!studentId || !q) return;
      const graded = gradeQuestion(q, response, gradingRef.current.settings);
      setAnswers((prev) => {
        if (prev[studentId]?.[questionId]) return prev; // first answer counts
        return {
          ...prev,
          [studentId]: { ...prev[studentId], [questionId]: { response, ...graded } },
        };
      });
    });
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        setConnected(true);
        await channel.track({ role: 'host' });
        broadcastState(stateRef.current);
      }
    });
    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
      setConnected(false);
    };
  }, [quizId, broadcastState]);

  const start = () => setState({ status: 'question', index: 0, scores: null });
  const next = () => {
    const index = stateRef.current.index + 1;
    if (index < questions.length) setState({ status: 'question', index, scores: null });
  };
  const finish = (scores) => setState({ status: 'ended', index: -1, scores });

  return { connected, state, students, answers, start, next, finish };
}

/**
 * A student's side.
 * @param {string} quizId
 * @param {{ id: string, name: string, color: string } | null} me
 */
export function useLiveStudent(quizId, me) {
  const [state, setState] = useState(LOBBY);
  const [hostHere, setHostHere] = useState(false);
  const [connected, setConnected] = useState(false);
  const [sent, setSent] = useState({}); // questionId -> response
  const channelRef = useRef(null);

  useEffect(() => {
    if (!supabase || !me) return;
    const channel = supabase.channel(channelName(quizId), {
      config: { broadcast: { self: false }, presence: { key: me.id } },
    });
    channelRef.current = channel;
    channel.on('broadcast', { event: 'state' }, ({ payload }) => payload && setState(payload));
    channel.on('presence', { event: 'sync' }, () => {
      setHostHere(Boolean(channel.presenceState().host));
    });
    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        setConnected(true);
        await channel.track({ role: 'student', name: me.name, color: me.color });
      }
    });
    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
      setConnected(false);
    };
  }, [quizId, me]);

  const answer = useCallback(
    (questionId, response) => {
      if (!me || sent[questionId] !== undefined) return;
      channelRef.current?.send({
        type: 'broadcast',
        event: 'answer',
        payload: { studentId: me.id, questionId, response },
      });
      setSent((s) => ({ ...s, [questionId]: response }));
    },
    [me, sent],
  );

  return { connected, hostHere, state, sent, answer };
}
