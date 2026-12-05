/** Flashcards: parts of the cell. */
import { presetTheme } from '../theme.js';

const template = {
  id: 'biology-cell',
  kind: 'deck',
  title: 'Biology 101: The Cell',
  subject: 'Science',
  level: 'Beginner',
  description: 'The parts of animal and plant cells, and how things move in and out of them.',
  theme: {
    ...presetTheme('classic'),
    preset: 'custom',
    font: 'rounded',
    accent: '#047857',
    cardFront: { type: 'solid', color: '#ECFDF5' },
  },
  content: {
    cards: [
      {
        id: 'nucleus',
        front: 'Nucleus',
        back: "Holds the cell's DNA and controls what the cell does",
      },
      {
        id: 'mitochondria',
        front: 'Mitochondria',
        back: 'Release energy from food by respiration',
      },
      { id: 'ribosome', front: 'Ribosome', back: 'Builds proteins' },
      { id: 'membrane', front: 'Cell membrane', back: 'Controls what enters and leaves the cell' },
      { id: 'cytoplasm', front: 'Cytoplasm', back: 'Jelly-like fluid where most reactions happen' },
      { id: 'wall', front: 'Cell wall', back: 'Rigid layer that supports plant cells' },
      {
        id: 'chloroplast',
        front: 'Chloroplast',
        back: 'Absorbs light to make food by photosynthesis',
      },
      { id: 'vacuole', front: 'Vacuole', back: 'Stores water and keeps plant cells firm' },
      {
        id: 'diffusion',
        front: 'Diffusion',
        back: 'Particles spreading from high to low concentration',
      },
      {
        id: 'osmosis',
        front: 'Osmosis',
        back: 'Diffusion of water through a partially permeable membrane',
      },
    ],
  },
  howItsMade: [
    {
      target: null,
      text: 'Each card has the term on the front and a short meaning on the back. Short backs keep Match the pairs easy to read.',
    },
    {
      target: 'nucleus',
      text: 'Every back is different, so the 60-second speed round can use the other cards as wrong answers.',
    },
    {
      target: 'diffusion',
      text: 'Related ideas (diffusion and osmosis) sit next to each other, so studying them in order shows how they differ.',
    },
  ],
};

export default template;
