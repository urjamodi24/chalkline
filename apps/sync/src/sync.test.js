import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import * as shared from '@chalkline/shared';
import { decideAccess, roomIdFor, roomKind } from './access.js';
import { credentialsFromProtocols, hashKey, keyMatches } from './keys.js';
import {
  cleanResponses,
  gradeQuestion,
  isValidQuestion,
  normalize,
  publicQuestion,
  readQuiz,
  responseText,
  resultsView,
} from './grading.js';
import { createLiveHub } from './live.js';

const mcq = { id: 'q1', type: 'mcq', prompt: '2 + 2', options: ['3', '4'], answer: 1 };
const tf = { id: 'q2', type: 'truefalse', prompt: 'Sky is blue', answer: true };
const gap = { id: 'q3', type: 'gap', prompt: 'Ich ___ müde', answer: 'bin', alternatives: [] };
const match = {
  id: 'q4',
  type: 'match',
  prompt: 'Match',
  pairs: [
    ['Haus', 'house'],
    ['Baum', 'tree'],
  ],
};

describe('access', () => {
  const owner = 'u-owner';
  const linkRoom = { owner_id: owner, visibility: 'link', link_access: 'edit' };
  const viewRoom = { owner_id: owner, visibility: 'link', link_access: 'view' };
  const privateRoom = { owner_id: owner, visibility: 'private', link_access: 'edit' };
  const base = { hasKey: true, isCreator: false, userId: null };

  test('names', () => {
    assert.equal(roomKind('quiz-abc'), 'quiz');
    assert.equal(roomKind('deck-abc'), 'deck');
    assert.equal(roomKind('abc'), 'board');
    assert.equal(roomIdFor('deck-abc'), 'abc');
  });

  test('a student cannot open a quiz someone else started', () => {
    assert.equal(decideAccess({ ...base, kind: 'quiz', room: null }).allowed, false);
    assert.equal(
      decideAccess({ ...base, kind: 'quiz', room: linkRoom, userId: 'u-x' }).allowed,
      false,
    );
  });

  test('the quiz creator and owner can', () => {
    assert.equal(
      decideAccess({ ...base, kind: 'quiz', room: null, isCreator: true }).allowed,
      true,
    );
    assert.equal(
      decideAccess({ ...base, kind: 'quiz', room: linkRoom, userId: owner }).allowed,
      true,
    );
  });

  test('old quizzes without a key stay open', () => {
    assert.equal(decideAccess({ ...base, kind: 'quiz', room: null, hasKey: false }).allowed, true);
  });

  test('view-only links', () => {
    assert.deepEqual(decideAccess({ ...base, kind: 'deck', room: viewRoom }), {
      allowed: true,
      readOnly: true,
    });
    assert.equal(
      decideAccess({ ...base, kind: 'deck', room: viewRoom, userId: owner }).readOnly,
      false,
    );
    assert.equal(decideAccess({ ...base, kind: 'deck', room: linkRoom }).readOnly, false);
  });

  test('private rooms', () => {
    assert.equal(decideAccess({ ...base, kind: 'board', room: privateRoom }).allowed, false);
    assert.equal(
      decideAccess({ ...base, kind: 'board', room: privateRoom, userId: 'm', isMember: true })
        .allowed,
      true,
    );
  });

  test('unsaved boards are open', () => {
    assert.deepEqual(decideAccess({ ...base, kind: 'board', room: null }), {
      allowed: true,
      readOnly: false,
    });
  });
});

describe('keys', () => {
  test('hash and match', () => {
    const key = 'abcdefghijklmnopqrstuv';
    assert.equal(keyMatches(key, hashKey(key)), true);
    assert.equal(keyMatches('zzzzzzzzzzzzzzzzzzzzzz', hashKey(key)), false);
    assert.equal(keyMatches(null, hashKey(key)), false);
  });

  test('credentials come from subprotocols', () => {
    const c = credentialsFromProtocols(
      'chalkline, t.eyJhbGciOiJIUzI1NiJ9.abc.def, k.abcdefghijklmnopqrstuv',
    );
    assert.equal(c.token, 'eyJhbGciOiJIUzI1NiJ9.abc.def');
    assert.equal(c.key, 'abcdefghijklmnopqrstuv');
    assert.deepEqual(credentialsFromProtocols(undefined), { token: null, key: null });
  });
});

describe('grading', () => {
  test('builds the tutor results: names, answers, right answers and late hand-ins', () => {
    const quiz = { title: 'German', settings: {}, questions: [mcq, gap] };
    const rows = [
      {
        id: 'r1',
        user_id: 'u-ben',
        mode: 'homework',
        score: 2,
        total: 2,
        responses: { q1: 1, q3: ' BIN ' },
        submitted_at: '2026-12-01T10:00:00Z',
        due_at: '2026-12-02T10:00:00Z',
      },
      {
        id: 'r2',
        user_id: null,
        guest_id: 'cara-browser-1',
        guest_name: 'Cara',
        mode: 'live',
        score: 0,
        total: 2,
        responses: { q1: 0, junk: 'x' },
        submitted_at: '2026-12-03T10:00:00Z',
        due_at: '2026-12-02T10:00:00Z',
      },
    ];
    const view = resultsView(quiz, rows, { 'u-ben': 'Ben' });
    assert.deepEqual(
      view.questions.map((q) => q.right),
      ['4', 'bin'],
    );
    const [ben, cara] = view.attempts;
    assert.equal(ben.name, 'Ben');
    assert.equal(ben.guest, false);
    assert.equal(ben.late, false);
    assert.deepEqual(ben.answers.q3, { text: ' BIN ', correct: true, score: 1 });
    assert.equal(cara.name, 'Cara');
    assert.equal(cara.guest, true);
    assert.equal(cara.late, true);
    assert.deepEqual(cara.answers.q1, { text: '3', correct: false, score: 0 });
    assert.deepEqual(cara.answers.q3, { text: '', correct: false, score: 0 });
    assert.equal('junk' in cara.answers, false);
  });

  test('writes out a student answer for the tutor', () => {
    assert.equal(responseText(mcq, 1), '4');
    assert.equal(responseText(tf, false), 'False');
    assert.equal(responseText(gap, 'bist'), 'bist');
    assert.equal(responseText(match, { 0: 'house', 1: 'tree' }), 'Haus = house, Baum = tree');
    assert.equal(responseText(match, { 1: 'house' }), 'Baum = house');
    const multi = { type: 'multi', options: ['2', '3', '4'], answers: [0, 1] };
    assert.equal(responseText(multi, [0, 2]), '2, 4');
    assert.equal(responseText({ type: 'order', items: ['a', 'b'] }, ['b', 'a']), 'b → a');
    assert.equal(responseText({ type: 'number', answer: 5 }, 4.5), '4.5');
    assert.equal(responseText(mcq, undefined), '');
    assert.equal(responseText(mcq, 7), '');
  });

  test('agrees with the shared package', () => {
    for (const q of [mcq, tf, gap]) {
      for (const r of [0, 1, true, false, 'bin', ' BIN ', 'bist', null]) {
        assert.deepEqual(gradeQuestion(q, r), shared.gradeQuestion(q, r), `${q.type} ${r}`);
      }
      assert.equal(isValidQuestion(q), shared.isValidQuestion(q));
    }
    for (const s of ['Ärger', ' Straße  ', 'MÜNCHEN']) {
      for (const opts of [{}, { ignoreAccents: true }, { ignoreCase: false }]) {
        assert.equal(normalize(s, opts), shared.normalize(s, opts));
      }
    }
    assert.equal(isValidQuestion(match), shared.isValidQuestion(match));
    assert.equal(isValidQuestion({ ...mcq, answer: 5 }), false);
  });

  test('newer types agree with the shared package', () => {
    const multi = {
      id: 'm',
      type: 'multi',
      prompt: 'Primes',
      options: ['2', '4', '5'],
      answers: [0, 2],
    };
    const order = { id: 'o', type: 'order', prompt: 'Sort', items: ['one', 'two', 'three'] };
    const number = { id: 'n', type: 'number', prompt: 'Half', answer: 0.5, tolerance: 0 };
    const cases = [
      [multi, [[0, 2], [0], [1], [0, 1, 2], 'x', null]],
      [order, [['one', 'two', 'three'], ['ONE', 'three', 'two'], 'x']],
      [number, [0.5, '0,5', '0.6', 'half', null]],
    ];
    for (const [q, responses] of cases) {
      assert.equal(isValidQuestion(q), shared.isValidQuestion(q), q.type);
      for (const r of responses) {
        assert.deepEqual(gradeQuestion(q, r), shared.gradeQuestion(q, r), `${q.type} ${r}`);
      }
      const p = publicQuestion(q);
      assert.equal('answers' in p || 'answer' in p, false);
    }
    assert.equal(isValidQuestion({ ...order, items: ['a', 'A'] }), false);
    // Order questions are never shown already in the right order.
    for (let i = 0; i < 30; i++) {
      const q = { ...order, id: `o${i}`, items: ['a', 'b'] };
      assert.notDeepEqual(publicQuestion(q).items, ['a', 'b']);
    }
  });

  test('pictures agree with the shared package and reach students', () => {
    const image = {
      src: 'https://x.supabase.co/storage/v1/object/public/media/u/a.webp',
      alt: 'A',
    };
    const inline = { src: 'data:image/webp;base64,AAAA', alt: '' };
    const cases = [
      { ...mcq, image, options: ['3', { text: '4', image }] },
      { ...mcq, options: [{ text: '', image: inline }, '4'] },
      { id: 'm', type: 'multi', prompt: '', options: [{ text: 'a', image }, 'b'], answers: [0] },
      { ...gap, image: inline },
      { ...mcq, image: { src: 'javascript:alert(1)' } },
      { ...mcq, image: { src: 'data:image/svg+xml;base64,PHN2Zz4=' } },
      { ...mcq, options: ['3', { text: '4', image: { src: 'http://x.com/a.png' } }] },
      { ...mcq, options: ['3', { text: 4 }] },
    ];
    for (const q of cases) {
      assert.equal(isValidQuestion(q), shared.isValidQuestion(q), JSON.stringify(q).slice(0, 80));
    }
    const p = publicQuestion(cases[0]);
    assert.deepEqual(p.image, image);
    assert.deepEqual(p.options, cases[0].options);
    assert.equal('answer' in p, false);
    assert.equal(gradeQuestion(cases[0], 1).correct, true);
  });

  test('match is answered with the chosen text', () => {
    assert.deepEqual(gradeQuestion(match, { 0: 'house', 1: 'tree' }), { correct: true, score: 1 });
    assert.deepEqual(gradeQuestion(match, { 0: 'house', 1: 'house' }), {
      correct: false,
      score: 0.5,
    });
  });

  test('students never see answers', () => {
    for (const q of [mcq, tf, gap, match]) {
      const p = publicQuestion(q);
      assert.equal('answer' in p, false);
      assert.equal('pairs' in p, false);
      assert.equal('alternatives' in p, false);
    }
    assert.deepEqual(publicQuestion(match).left, ['Haus', 'Baum']);
    assert.deepEqual([...publicQuestion(match).right].sort(), ['house', 'tree']);
  });

  test('reads a quiz document', () => {
    const doc = new Y.Doc();
    doc.getMap('meta').set('title', 'German');
    doc.getMap('questions').set('q2', { ...tf, order: 2 });
    doc.getMap('questions').set('q1', { ...mcq, order: 1 });
    doc.getMap('questions').set('bad', { id: 'bad', type: 'mcq', prompt: '', options: [] });
    const quiz = readQuiz(doc);
    assert.equal(quiz.title, 'German');
    assert.deepEqual(
      quiz.questions.map((q) => q.id),
      ['q1', 'q2'],
    );
  });

  test('cleans responses', () => {
    assert.deepEqual(cleanResponses([mcq, gap], { q1: '1', q3: 'x'.repeat(500) }), {
      q3: 'x'.repeat(200),
    });
  });
});

describe('live quizzes', () => {
  /** A fake socket that remembers what it was sent. */
  function socket() {
    return {
      sent: [],
      closed: null,
      send(text) {
        this.sent.push(JSON.parse(text));
      },
      close(code) {
        this.closed = code;
      },
      get last() {
        return this.sent.filter((m) => m.type === 'state').at(-1);
      },
    };
  }

  function hub() {
    const saved = [];
    const h = createLiveHub({
      loadQuiz: async () => ({ title: 'Quiz', settings: {}, questions: [mcq, tf] }),
      canHost: async (_id, userId, key) => key === 'tutor-key' || userId === 'owner',
      saveResults: async (rows) => saved.push(...rows),
    });
    return { h, saved };
  }

  async function join(h, role, { userId = null, key = null, guestId, name } = {}) {
    const s = socket();
    const c = h.connect('quiz1', s, { userId, key });
    await c.message(JSON.stringify({ type: 'hello', role, guestId, name }));
    return { s, c, say: (m) => c.message(JSON.stringify(m)) };
  }

  test('the quiz look reaches students once, not with every update', async () => {
    const theme = { preset: 'dark' };
    const h = createLiveHub({
      loadQuiz: async () => ({ title: 'Quiz', theme, settings: {}, questions: [mcq, tf] }),
      canHost: async () => true,
      saveResults: async () => {},
    });
    const early = await join(h, 'student', { guestId: 'g-early-student-0001', name: 'A' });
    await join(h, 'host', { key: 'k' });
    const late = await join(h, 'student', { guestId: 'g-late-student-00001', name: 'B' });
    for (const s of [early.s, late.s]) {
      const themes = s.sent.filter((m) => m.type === 'theme');
      assert.equal(themes.length, 1);
      assert.deepEqual(themes[0].theme, theme);
      assert.equal('theme' in s.last, false);
    }
  });

  test('only the owner or creator can host', async () => {
    const { h } = hub();
    const outsider = await join(h, 'host');
    assert.equal(outsider.s.closed, 4403);
    const tutor = await join(h, 'host', { key: 'tutor-key' });
    assert.equal(tutor.s.closed, null);
    assert.equal(tutor.s.last.role, 'host');
  });

  test('students cannot move the quiz on or answer for others', async () => {
    const { h } = hub();
    const tutor = await join(h, 'host', { key: 'tutor-key' });
    const anna = await join(h, 'student', { guestId: 'anna123', name: 'Anna' });
    await anna.say({ type: 'finish' });
    await anna.say({ type: 'state', status: 'ended' });
    assert.equal(tutor.s.last.status, 'lobby');
    await tutor.say({ type: 'start' });
    assert.equal(anna.s.last.question.id, 'q1');
    assert.equal('answer' in anna.s.last.question, false, 'no answer key for students');
    await anna.say({ type: 'answer', questionId: 'q1', response: 1 });
    await anna.say({ type: 'answer', questionId: 'q1', response: 0 }); // second answer ignored
    assert.equal(anna.s.last.myAnswer, 1);
    const row = tutor.s.last.students.find((x) => x.name === 'Anna');
    assert.deepEqual(row.answers.q1, { correct: true, score: 1 });
  });

  test('a tutor refresh keeps the quiz going', async () => {
    const { h } = hub();
    const tutor = await join(h, 'host', { key: 'tutor-key' });
    const anna = await join(h, 'student', { guestId: 'anna123', name: 'Anna' });
    await tutor.say({ type: 'start' });
    await anna.say({ type: 'answer', questionId: 'q1', response: 1 });
    tutor.c.close();
    const again = await join(h, 'host', { key: 'tutor-key' });
    assert.equal(again.s.last.status, 'question');
    assert.equal(again.s.last.students[0].answers.q1.correct, true);
    assert.equal(anna.s.last.status, 'question');
  });

  test('a student who drops out still gets their score, and it is saved', async () => {
    const { h, saved } = hub();
    const tutor = await join(h, 'host', { key: 'tutor-key' });
    const ben = await join(h, 'student', { userId: 'u-ben', name: 'Ben' });
    await tutor.say({ type: 'start' });
    await ben.say({ type: 'answer', questionId: 'q1', response: 1 });
    ben.c.close();
    await tutor.say({ type: 'next' });
    await tutor.say({ type: 'finish' });
    const back = await join(h, 'student', { userId: 'u-ben', name: 'Ben' });
    assert.equal(back.s.last.status, 'ended');
    assert.equal(back.s.last.myScore, 1);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].user_id, 'u-ben');
    assert.equal(saved[0].score, 1);
    assert.equal(saved[0].total, 2);
  });

  test('a guest in a live quiz is saved with their name, so the tutor sees their answers', async () => {
    const { h, saved } = hub();
    const tutor = await join(h, 'host', { key: 'tutor-key' });
    const cara = await join(h, 'student', { guestId: 'cara-browser-1', name: 'Cara' });
    await tutor.say({ type: 'start' });
    await cara.say({ type: 'answer', questionId: 'q1', response: 0 });
    await tutor.say({ type: 'finish' });
    assert.equal(saved.length, 1);
    assert.equal(saved[0].user_id, undefined);
    assert.equal(saved[0].guest_id, 'cara-browser-1');
    assert.equal(saved[0].guest_name, 'Cara');
    assert.deepEqual(saved[0].responses, { q1: 0 });
  });

  test('joining after the end is not taking part', async () => {
    const { h } = hub();
    const tutor = await join(h, 'host', { key: 'tutor-key' });
    await tutor.say({ type: 'start' });
    await tutor.say({ type: 'next' });
    await tutor.say({ type: 'finish' });
    const late = await join(h, 'student', { guestId: 'late1234', name: 'Late' });
    assert.equal(late.s.last.myScore, null);
  });

  test('answers to a closed question are refused', async () => {
    const { h } = hub();
    const tutor = await join(h, 'host', { key: 'tutor-key' });
    const anna = await join(h, 'student', { guestId: 'anna123' });
    await tutor.say({ type: 'start' });
    await anna.say({ type: 'answer', questionId: 'q2', response: true });
    assert.equal(anna.s.sent.at(-1).type, 'error');
  });
});
