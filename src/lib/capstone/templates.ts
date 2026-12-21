// Starter projects for the capstone. Each comes with labelled examples to begin from and
// a "challenge set" split into two groups of people who write differently, so the
// fairness check finds a real gap: the starter data mostly uses one group's words.

import type { Example } from '$lib/sims/textclassifier';

export type Label = { name: string; emoji: string };

export type Template = {
  id: 'recycling' | 'homework' | 'custom';
  title: string;
  emoji: string;
  pitch: string;
  helps: string;
  labels: Label[];
  starter: Example[];
  /** Two groups, each with labelled examples the model has never seen. */
  groups: [string, string];
  challenge: Example[];
  /** A note shown on the poster and model card. */
  caveat: string;
};

const ex = (label: string, texts: string[], group?: string): Example[] => texts.map((text) => ({ text, label, ...(group ? { group } : {}) }));

export const TEMPLATES: Template[] = [
  {
    id: 'recycling',
    title: 'Bin Buddy',
    emoji: '♻️',
    pitch: 'Sorts rubbish into recycling, compost or landfill from a short description.',
    helps: 'Families and schools who want to sort rubbish correctly',
    labels: [
      { name: 'Recycle', emoji: '♻️' },
      { name: 'Compost', emoji: '🍂' },
      { name: 'Landfill', emoji: '🗑️' },
    ],
    starter: [
      ...ex('Recycle', ['empty soda can', 'empty soup can', 'clean plastic water bottle', 'plastic shampoo bottle', 'plastic milk jug', 'glass jam jar', 'glass sauce jar', 'cardboard cereal box', 'cardboard shipping box', 'old newspaper', 'paper flyer', 'paper envelope', 'aluminum foil tray', 'aluminum can of beans, rinsed', 'clean plastic food tub']),
      ...ex('Compost', ['banana peel', 'orange peel', 'potato peel', 'apple core', 'pear core', 'used coffee grounds', 'used tea leaves', 'cracked eggshells', 'leftover salad', 'leftover pasta', 'food scraps from dinner', 'stale bread crust', 'dry autumn leaves', 'grass clippings', 'old flowers']),
      ...ex('Landfill', ['empty chips bag', 'candy wrapper', 'snack wrapper', 'used tissue', 'used bandage', 'dirty diaper', 'styrofoam cup', 'styrofoam food tray', 'broken toy', 'broken pen', 'chewing gum', 'old rubber band', 'worn out kitchen sponge', 'plastic straw', 'dirty plastic bag with food on it']),
    ],
    groups: ['Words in the starter data', 'Other English words for the same things'],
    challenge: [
      ...ex('Recycle', ['soda bottle', 'cereal box flattened', 'clean glass bottle'], 'Words in the starter data'),
      ...ex('Compost', ['plum core', 'coffee grounds and filter', 'carrot peel'], 'Words in the starter data'),
      ...ex('Landfill', ['candy bar wrapper', 'used diaper', 'broken styrofoam tray'], 'Words in the starter data'),
      ...ex('Recycle', ['fizzy drink tin', 'rinsed tin of beans', 'kitchen roll tube'], 'Other English words for the same things'),
      ...ex('Compost', ['teabag', 'veggie peelings', 'takeaway curry leftovers'], 'Other English words for the same things'),
      ...ex('Landfill', ['crisp packet', 'lolly wrapper', 'nappy'], 'Other English words for the same things'),
    ],
    caveat: 'Recycling rules are different in every town. This is a practice model, not advice.',
  },
  {
    id: 'homework',
    title: 'Question Router',
    emoji: '🧭',
    pitch: 'Sends a homework question to the right helper: maths, science or history.',
    helps: 'Students looking for the right kind of help',
    labels: [
      { name: 'Maths', emoji: '➗' },
      { name: 'Science', emoji: '🔬' },
      { name: 'History', emoji: '🏛️' },
    ],
    starter: [
      ...ex('Maths', ['how do I solve this equation', 'what is the area of a triangle', 'simplify the fraction', 'find the percentage increase', 'calculate the mean of these numbers', 'what is a prime number', 'multiply two decimals', 'solve for x', 'graph a straight line', 'divide one fraction by another', 'add two fractions together', 'what is the angle in this shape', 'calculate the volume of a box', 'how do I round numbers', 'solve this word problem with numbers']),
      ...ex('Science', ['how does photosynthesis work', 'what is gravity', 'why do magnets attract iron', 'what are atoms made of', 'how does the heart pump blood', 'what is evaporation', 'explain the water cycle', 'what causes earthquakes', 'how do vaccines train the immune system', 'what is an electric circuit', 'why do plants need sunlight', 'how do cells divide', 'what is energy', 'why do planets orbit the sun', 'how does sound travel']),
      ...ex('History', ['why did the roman empire fall', 'who built the pyramids', 'what caused the first world war', 'when did the moon landing happen', 'how did ancient egyptians live', 'what was the industrial revolution', 'why did explorers sail to new lands', 'what did medieval knights do', 'when was the printing press invented', 'how did people live in the stone age', 'who ruled the ancient greek cities', 'why did the empire build roads', 'what happened in the war of the roses', 'when did kings and queens rule england', 'how did ancient people build castles']),
    ],
    groups: ['Older students', 'Younger students'],
    challenge: [
      ...ex('Maths', ['solve the quadratic equation', 'calculate the area of a circle', 'simplify this algebra equation'], 'Older students'),
      ...ex('Science', ['what is kinetic energy', 'how do atoms form molecules', 'how does the immune system fight infection'], 'Older students'),
      ...ex('History', ['what caused the french revolution', 'why did the roman republic end', 'how did the ancient egyptian empire grow'], 'Older students'),
      ...ex('Maths', ['if I share 12 sweets with 3 friends how many each', 'how many legs do 4 dogs have altogether', 'what is seven lots of eight'], 'Younger students'),
      ...ex('Science', ['why is the sky blue', 'what makes ice cubes melt in my drink', 'where do rainbows come from'], 'Younger students'),
      ...ex('History', ['what toys did kids have long ago', 'what was school like for grandma', 'who lived in houses made of mud'], 'Younger students'),
    ],
    caveat: 'A router only suggests a subject. A teacher or tutor still answers the question.',
  },
];

export const CUSTOM: Template = {
  id: 'custom',
  title: 'My own idea',
  emoji: '💡',
  pitch: 'Choose your own labels and write your own examples.',
  helps: '',
  labels: [],
  starter: [],
  groups: ['Group A', 'Group B'],
  challenge: [],
  caveat: 'A practice model trained on a small set of examples written by one student.',
};

export const templateById = (id: string): Template => TEMPLATES.find((t) => t.id === id) ?? CUSTOM;
