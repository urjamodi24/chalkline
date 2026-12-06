/**
 * Live quizzes, run by the sync server.
 *
 * The tutor (host) and students connect to ws://host/live/<quiz id> and send JSON.
 * The server keeps each quiz's state, so a refresh or a dropped connection loses
 * nothing: the tutor's screen and each student's answers come back on reconnect.
 * Only a host may move the quiz on, each student can only answer as themselves,
 * students never receive the answers, and the server does the marking.
 *
 * Messages from browsers:
 *   { type: 'hello', role: 'host' | 'student', guestId?, name?, color? }   first message
 *   host:    { type: 'start' } { type: 'next' } { type: 'finish' } { type: 'reset' }
 *   student: { type: 'answer', questionId, response }
 * Messages to browsers:
 *   { type: 'state', ... }   the host gets everything; a student gets their own view
 *   { type: 'error', message }
 */
import { cleanResponses, gradeQuestion, publicQuestion, rightAnswer } from './grading.js';

const IDLE_MS = 2 * 60 * 60 * 1000; // forget a quiz nobody has been in for two hours
const NAME_MAX = 32;

/**
 * @param {object} deps
 * @param {(quizId: string) => Promise<{ title: string, settings: object, questions: object[] }>} deps.loadQuiz
 * @param {(quizId: string, userId: string | null, key: string | null) => Promise<boolean>} deps.canHost
 * @param {(rows: object[]) => Promise<void>} deps.saveResults  students' results (accounts and named guests)
 */
export function createLiveHub({ loadQuiz, canHost, saveResults }) {
  /** @type {Map<string, any>} */
  const sessions = new Map();

  function session(quizId) {
    let s = sessions.get(quizId);
    if (!s) {
      s = {
        quizId,
        status: 'lobby',
        index: -1,
        title: '',
        theme: null,
        settings: {},
        questions: [],
        students: new Map(), // id -> { name, color, userId }
        answers: new Map(), // student id -> Map(question id -> { response, correct, score })
        conns: new Map(), // socket-like -> { role, studentId }
        idleTimer: null,
      };
      sessions.set(quizId, s);
    }
    clearTimeout(s.idleTimer);
    return s;
  }

  const scoreOf = (s, studentId) => {
    const mine = s.answers.get(studentId);
    if (!mine) return 0;
    let sum = 0;
    mine.forEach((a) => (sum += a.score));
    return Math.round(sum * 100) / 100;
  };

  const onlineIds = (s) => {
    const ids = new Set();
    s.conns.forEach((c) => c.role === 'student' && ids.add(c.studentId));
    return ids;
  };

  function hostView(s) {
    const online = onlineIds(s);
    const q = s.status === 'question' ? s.questions[s.index] : null;
    return {
      type: 'state',
      role: 'host',
      status: s.status,
      index: s.index,
      total: s.questions.length,
      title: s.title,
      question: q ? { ...q, rightAnswer: rightAnswer(q) } : null,
      students: [...s.students].map(([id, st]) => {
        const answers = {};
        s.answers
          .get(id)
          ?.forEach((a, qid) => (answers[qid] = { correct: a.correct, score: a.score }));
        return {
          id,
          name: st.name,
          color: st.color,
          online: online.has(id),
          answers,
          score: scoreOf(s, id),
        };
      }),
    };
  }

  function studentView(s, studentId) {
    const q = s.status === 'question' ? s.questions[s.index] : null;
    const mine = s.answers.get(studentId);
    const tookPart = s.students.has(studentId);
    let hostHere = false;
    s.conns.forEach((c) => c.role === 'host' && (hostHere = true));
    return {
      type: 'state',
      role: 'student',
      status: s.status,
      index: s.index,
      total: s.questions.length,
      title: s.title,
      hostHere,
      question: q ? publicQuestion(q) : null,
      myAnswer: q && mine?.has(q.id) ? mine.get(q.id).response : null,
      // Everyone who joined before the end gets a score, even after dropping out.
      myScore: s.status === 'ended' && tookPart ? scoreOf(s, studentId) : null,
    };
  }

  function sendTo(conn, message) {
    try {
      conn.send(JSON.stringify(message));
    } catch {
      // the socket is closing; its close handler cleans up
    }
  }

  /**
   * The quiz's look goes in its own message, sent on joining and when the quiz is (re)loaded,
   * not with every state update: a background picture can be large.
   */
  function sendTheme(s, conn) {
    const message = { type: 'theme', theme: s.theme };
    if (conn) sendTo(conn, message);
    else s.conns.forEach((_, c) => sendTo(c, message));
  }

  function broadcast(s) {
    const host = hostView(s);
    s.conns.forEach((c, conn) =>
      sendTo(conn, c.role === 'host' ? host : studentView(s, c.studentId)),
    );
  }

  async function finish(s) {
    s.status = 'ended';
    s.index = -1;
    const rows = [];
    s.students.forEach((st, id) => {
      // Signed-in students are saved under their account, guests under their browser id
      // and name (guests need migration 0006; until then their rows are refused and logged).
      const who = st.userId
        ? { user_id: st.userId }
        : id.startsWith('g-')
          ? { guest_id: id.slice(2), guest_name: st.name }
          : null;
      if (!who) return;
      const responses = {};
      s.answers.get(id)?.forEach((a, qid) => (responses[qid] = a.response));
      rows.push({
        ...who,
        quiz_id: s.quizId,
        quiz_title: s.title || 'Live quiz',
        score: scoreOf(s, id),
        total: s.questions.length,
        responses: cleanResponses(s.questions, responses),
        mode: 'live',
        due_at: null,
      });
    });
    if (rows.length) {
      try {
        await saveResults(rows);
      } catch (err) {
        console.error(`[live ${s.quizId}] could not save results`, err.message);
      }
    }
  }

  async function onHostMessage(s, msg, conn) {
    if (msg.type === 'start' || msg.type === 'reset') {
      const quiz = await loadQuiz(s.quizId);
      s.title = quiz.title;
      s.theme = quiz.theme || null;
      s.settings = quiz.settings;
      s.questions = quiz.questions;
      s.answers = new Map();
      sendTheme(s);
      if (msg.type === 'reset') {
        s.status = 'lobby';
        s.index = -1;
      } else if (!s.questions.length) {
        sendTo(conn, { type: 'error', message: 'This quiz has no finished questions yet.' });
        return;
      } else {
        s.status = 'question';
        s.index = 0;
      }
    } else if (msg.type === 'next') {
      if (s.status !== 'question' || s.index + 1 >= s.questions.length) return;
      s.index += 1;
    } else if (msg.type === 'finish') {
      if (s.status !== 'question') return;
      await finish(s);
    } else {
      return;
    }
    broadcast(s);
  }

  function onStudentMessage(s, msg, conn, studentId) {
    if (msg.type !== 'answer') return;
    const q = s.status === 'question' ? s.questions[s.index] : null;
    if (!q || msg.questionId !== q.id) {
      sendTo(conn, { type: 'error', message: 'That question is closed.' });
      return;
    }
    let mine = s.answers.get(studentId);
    if (!mine) s.answers.set(studentId, (mine = new Map()));
    if (!mine.has(q.id)) {
      const response = cleanResponses([q], { [q.id]: msg.response })[q.id];
      if (response === undefined) return;
      mine.set(q.id, { response, ...gradeQuestion(q, response, s.settings) });
    }
    broadcast(s);
  }

  return {
    sessions,

    /**
     * A new connection. `conn` needs send(string) and close(code, reason).
     * @param {string} quizId
     * @param {{ send: Function, close: Function }} conn
     * @param {{ userId: string | null, key: string | null }} auth
     * @returns {{ message: (text: string) => Promise<void>, close: () => void }}
     */
    connect(quizId, conn, { userId, key }) {
      let joined = null; // { role, studentId } after hello
      let s = null;
      let queue = Promise.resolve(); // handle one message at a time per connection

      const handle = async (text) => {
        let msg;
        try {
          msg = JSON.parse(text);
        } catch {
          return;
        }
        if (!msg || typeof msg.type !== 'string') return;

        if (!joined) {
          if (msg.type !== 'hello') return;
          if (msg.role === 'host') {
            if (!(await canHost(quizId, userId, key))) {
              conn.close(4403, 'only the quiz owner can run it');
              return;
            }
            joined = { role: 'host', studentId: null };
          } else {
            const guestId = typeof msg.guestId === 'string' ? msg.guestId.slice(0, 40) : '';
            const studentId =
              userId || (/^[A-Za-z0-9_-]{6,40}$/.test(guestId) ? `g-${guestId}` : null);
            if (!studentId) {
              conn.close(4400, 'missing student id');
              return;
            }
            joined = { role: 'student', studentId };
          }
          s = session(quizId);
          if (joined.role === 'host' && s.status === 'lobby' && !s.questions.length) {
            const quiz = await loadQuiz(quizId);
            s.title = quiz.title;
            s.theme = quiz.theme || null;
            s.settings = quiz.settings;
            s.questions = quiz.questions;
            // Students who joined before the host now get the look too.
            sendTheme(s);
          }
          if (joined.role === 'student') {
            const name =
              String(msg.name || '')
                .trim()
                .slice(0, NAME_MAX) || 'Student';
            const color = /^#[0-9a-fA-F]{6}$/.test(msg.color) ? msg.color : '#4f46e5';
            // Joining after the quiz ended does not make you part of it.
            if (s.status !== 'ended' || s.students.has(joined.studentId)) {
              s.students.set(joined.studentId, { name, color, userId });
            }
          }
          s.conns.set(conn, joined);
          if (s.theme) sendTheme(s, conn);
          broadcast(s);
          return;
        }

        if (joined.role === 'host') await onHostMessage(s, msg, conn);
        else onStudentMessage(s, msg, conn, joined.studentId);
      };

      return {
        message(text) {
          queue = queue
            .then(() => handle(text))
            .catch((err) => {
              console.error(`[live ${quizId}]`, err.message);
              sendTo(conn, { type: 'error', message: 'Something went wrong on the server.' });
            });
          return queue;
        },
        close() {
          if (!s) return;
          s.conns.delete(conn);
          broadcast(s);
          if (s.conns.size === 0) {
            const current = s;
            current.idleTimer = setTimeout(() => {
              if (current.conns.size === 0) sessions.delete(quizId);
            }, IDLE_MS);
            current.idleTimer.unref?.();
          }
        },
      };
    },
  };
}
