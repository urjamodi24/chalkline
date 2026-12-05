/** Quiz: capital cities. Shows multiple choice, true/false, choose-all and match. */
import { presetTheme } from '../theme.js';

const template = {
  id: 'world-capitals',
  kind: 'quiz',
  title: 'World Capitals',
  subject: 'Geography',
  level: 'Beginner',
  description: 'Capital cities from every continent, including a few that catch people out.',
  theme: {
    ...presetTheme('classic'),
    preset: 'custom',
    background: { type: 'gradient', gradient: ['#E0F2FE', '#DCFCE7'], angle: 135 },
    accent: '#0369A1',
  },
  content: {
    settings: { ignoreCase: true, ignoreAccents: true },
    questions: [
      {
        id: 'australia',
        type: 'mcq',
        prompt: 'What is the capital of Australia?',
        options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'],
        answer: 2,
      },
      {
        id: 'toronto',
        type: 'truefalse',
        prompt: 'Toronto is the capital of Canada.',
        answer: false,
      },
      {
        id: 'which-capitals',
        type: 'multi',
        prompt: 'Which of these are capital cities?',
        options: ['Nairobi', 'Lagos', 'Cairo', 'Casablanca', 'Lima'],
        answers: [0, 2, 4],
      },
      {
        id: 'japan',
        type: 'mcq',
        prompt: 'What is the capital of Japan?',
        options: ['Osaka', 'Kyoto', 'Tokyo', 'Hiroshima'],
        answer: 2,
      },
      {
        id: 'italy',
        type: 'gap',
        prompt: 'The capital of Italy is ___.',
        answer: 'Rome',
        alternatives: ['Roma'],
      },
      {
        id: 'europe',
        type: 'match',
        prompt: 'Match each country to its capital',
        pairs: [
          ['France', 'Paris'],
          ['Germany', 'Berlin'],
          ['Spain', 'Madrid'],
          ['Egypt', 'Cairo'],
        ],
      },
    ],
  },
  howItsMade: [
    {
      target: 'australia',
      text: 'The wrong options are the cities people most often guess, which makes this a good check of real knowledge.',
    },
    {
      target: 'toronto',
      text: 'A true/false question works best for a common mistake, like thinking the biggest city is the capital.',
    },
    {
      target: 'which-capitals',
      text: "A 'choose all that apply' question. Three options are right. Each right pick earns part of the point and each wrong pick takes part away.",
    },
    {
      target: 'italy',
      text: "'Roma' is added as another accepted answer, so the Italian name counts too.",
    },
  ],
};

export default template;
