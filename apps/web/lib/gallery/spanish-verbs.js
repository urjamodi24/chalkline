/** Quiz: ten everyday Spanish verbs. Shows multiple choice, gap, match and true/false. */
import { presetTheme } from '../theme.js';

const template = {
  id: 'spanish-verbs',
  kind: 'quiz',
  title: 'Basic Spanish Verbs',
  subject: 'Languages',
  level: 'Beginner',
  description: 'Common -ar, -er and -ir verbs: what they mean and their present tense.',
  theme: presetTheme('chalkboard'),
  content: {
    settings: { ignoreCase: true, ignoreAccents: true },
    questions: [
      {
        id: 'hablar',
        type: 'mcq',
        prompt: "What does 'hablar' mean?",
        options: ['to eat', 'to speak', 'to live', 'to run'],
        answer: 1,
      },
      {
        id: 'comer',
        type: 'mcq',
        prompt: "Which verb means 'to eat'?",
        options: ['beber', 'vivir', 'comer', 'escribir'],
        answer: 2,
      },
      {
        id: 'hablo',
        type: 'gap',
        prompt: 'Yo ___ español. (hablar)',
        answer: 'hablo',
        alternatives: ['yo hablo'],
      },
      {
        id: 'estas',
        type: 'gap',
        prompt: '¿Dónde ___ tú? (estar)',
        answer: 'estás',
        alternatives: [],
      },
      {
        id: 'pairs',
        type: 'match',
        prompt: 'Match each verb to its meaning',
        pairs: [
          ['beber', 'to drink'],
          ['escribir', 'to write'],
          ['aprender', 'to learn'],
          ['trabajar', 'to work'],
        ],
      },
      {
        id: 'er-verb',
        type: 'truefalse',
        prompt: "'Comer' is an -er verb.",
        answer: true,
      },
      {
        id: 'tu-ending',
        type: 'mcq',
        prompt: "Which ending does 'tú' take for -ar verbs in the present tense?",
        options: ['-o', '-as', '-es', '-amos'],
        answer: 1,
      },
    ],
  },
  howItsMade: [
    {
      target: null,
      text: "The quiz has 'Ignore accents' turned on, so students who can't type á or é are not marked wrong for it.",
    },
    {
      target: 'hablar',
      text: 'A multiple-choice question: the wrong options are real verb meanings, so guessing is harder.',
    },
    {
      target: 'hablo',
      text: "A fill-the-gap question. The verb in brackets is the hint. 'yo hablo' is added as another accepted answer, for students who type the whole phrase.",
    },
    {
      target: 'estas',
      text: "The answer is 'estás', but because accents are ignored, 'estas' is also right.",
    },
    {
      target: 'pairs',
      text: 'A match question. Each row is a pair: the verb on the left, its meaning on the right. Students see the right side shuffled.',
    },
  ],
};

export default template;
