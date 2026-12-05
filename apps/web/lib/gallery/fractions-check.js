/** Quiz: fractions. Shows number answers, put-in-order and choose-all. */
import { presetTheme } from '../theme.js';
import { PIES } from './pictures.js';

const template = {
  id: 'fractions-check',
  kind: 'quiz',
  title: 'Fractions Check',
  subject: 'Maths',
  level: 'Intermediate',
  description: 'Comparing, adding and converting fractions. Good as a quick lesson starter.',
  theme: presetTheme('pastel'),
  content: {
    settings: { ignoreCase: true, ignoreAccents: false },
    questions: [
      {
        id: 'shaded',
        type: 'mcq',
        prompt: 'What fraction of this circle is shaded?',
        image: { src: PIES['3/8'], alt: 'A circle cut into 8 equal parts, with 3 parts shaded' },
        options: ['3/5', '3/8', '5/8', '1/3'],
        answer: 1,
      },
      {
        id: 'pick',
        type: 'mcq',
        prompt: 'Which circle has 3/4 shaded?',
        options: [
          { text: '', image: { src: PIES['1/2'], alt: 'A circle with 1 of 2 parts shaded' } },
          { text: '', image: { src: PIES['3/4'], alt: 'A circle with 3 of 4 parts shaded' } },
          { text: '', image: { src: PIES['1/4'], alt: 'A circle with 1 of 4 parts shaded' } },
          { text: '', image: { src: PIES['2/3'], alt: 'A circle with 2 of 3 parts shaded' } },
        ],
        answer: 1,
      },
      {
        id: 'add',
        type: 'number',
        prompt: 'What is 1/2 + 1/4? Give your answer as a decimal.',
        answer: 0.75,
        tolerance: 0,
      },
      {
        id: 'decimal',
        type: 'number',
        prompt: 'Write 3/8 as a decimal, rounded to two places.',
        answer: 0.38,
        tolerance: 0.005,
      },
      {
        id: 'order',
        type: 'order',
        prompt: 'Put these fractions in order, smallest first',
        items: ['1/8', '1/4', '1/2', '3/4'],
      },
      {
        id: 'same',
        type: 'mcq',
        prompt: 'Which fraction is the same as 2/4?',
        options: ['1/3', '1/2', '2/3', '3/4'],
        answer: 1,
      },
      {
        id: 'whole',
        type: 'truefalse',
        prompt: '5/5 is equal to 1.',
        answer: true,
      },
      {
        id: 'bigger',
        type: 'multi',
        prompt: 'Which of these are bigger than 1/2?',
        options: ['2/3', '3/8', '5/6', '1/3'],
        answers: [0, 2],
      },
    ],
  },
  howItsMade: [
    {
      target: 'shaded',
      text: 'A picture on the question. Use "Add picture" under the question, and write a short description so students using a screen reader can answer too.',
    },
    {
      target: 'pick',
      text: 'Each option is a picture with no text. Every picture has its own description, which is read out instead.',
    },
    {
      target: 'add',
      text: 'A number question. The student types a number, and both 0.75 and 0,75 are accepted.',
    },
    {
      target: 'decimal',
      text: 'The tolerance is 0.005, so 0.375 and 0.38 are both marked right.',
    },
    {
      target: 'order',
      text: 'An order question. Write the items in the right order here; students see them shuffled and earn part of the point for each item in the right place.',
    },
  ],
};

export default template;
