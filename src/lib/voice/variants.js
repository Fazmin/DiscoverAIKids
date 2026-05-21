// Every line Bit can say inside the Explorer (Tier 1) activities, so `npm run narration`
// can record each one ahead of time. Bit's replies sit in an aria-live region and are read
// aloud whenever it changes (src/lib/lesson/ActivityStep.svelte). The whole region is one
// spoken line, so a reply with a tip under it (Sandwich Bot) is listed as one line.
//
// Plain JavaScript, so scripts/build-narration.mjs can import it straight from Node. Below
// is one small function per activity, mirroring the replies in its .svelte file (Tier 1
// wording only: Innovators hear the system voice). Data the activities import from
// src/lib/sims or ./parts is copied in COPIES. src/lib/voice/variants.test.ts checks the
// copies against the originals, and fails when an activity's wording no longer appears
// here: after changing what Bit says in an activity, change it here too.
//
// Every templated reply is listed: none depends on free text or an unbounded count.

import { cleanSpeech } from '../narration-key.js';

// ---------------------------------------------------------------- shared helpers

/**
 * Seeded random numbers: seeded() in src/lib/activities/types.ts and rng() in
 * src/lib/sims/random.ts (the same function).
 * @param {number} seed
 */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * shuffled() in src/lib/activities/types.ts.
 * @template T
 * @param {T[]} items
 * @param {() => number} rand
 * @returns {T[]}
 */
function shuffled(items, rand) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** What an aria-live region with several parts reads as: the parts, one after another. */
const region = (/** @type {(string | null | undefined)[]} */ ...parts) => parts.filter(Boolean).join(' ');

// ---------------------------------------------------------------- copies of sim data

/** Copied from src/lib/sims/recipe.ts. */
const recipe = {
  /**
   * @param {any[]} steps
   * @param {string[]} order
   * @returns {{ done: string[], status: 'done' | 'oops' | 'short', failAt: number, missing: string[] }}
   */
  runRecipe(steps, order) {
    const byId = new Map(steps.map((s) => [s.id, s]));
    /** @type {string[]} */
    const done = [];
    for (let i = 0; i < order.length; i++) {
      const step = byId.get(order[i]);
      if (!step) continue;
      const missing = (step.needs ?? []).filter((/** @type {string} */ n) => !done.includes(n));
      if (missing.length) return { done, status: 'oops', failAt: i, missing };
      if (!done.includes(step.id)) done.push(step.id);
    }
    const missing = steps.filter((s) => !done.includes(s.id)).map((s) => s.id);
    return { done, status: missing.length ? 'short' : 'done', failAt: order.length, missing };
  },
  /**
   * @param {any} step
   * @param {string[]} missing
   * @returns {string}
   */
  oopsLine(step, missing) {
    const o = step.oops;
    if (typeof o === 'string' && o.trim()) return o;
    if (o && typeof o === 'object') {
      const line = missing.map((m) => o[m]).find(Boolean) ?? Object.values(o)[0];
      if (line) return line;
    }
    return `I can't ${step.text.toLowerCase()} yet. Something has to happen first!`;
  },
};

/** Copied from src/lib/sims/ngram.ts (a word-pair model; `order` 2 falls back to one word). */
const ngram = (() => {
  const START = '<s>';
  const END = '.';
  const STORY_SENTENCES = [
    'Once upon a time there was a little dog.',
    'Once upon a time there was a big cat.',
    'Once upon a time a robot went to the moon.',
    'Once upon a time the cat ate a pizza.',
    'The dog ran to the park.',
    'The dog ate a big pizza.',
    'The dog likes to dance.',
    'The dog can jump very high.',
    'The cat sat on the mat.',
    'The cat likes to sleep.',
    'The cat ran to the moon.',
    'The robot likes to sing.',
    'The robot can dance.',
    'The robot ate a banana.',
    'The little robot ate a pizza.',
    'The big cat can jump.',
    'My dog likes to eat cake.',
    'My cat can sing.',
    'My robot went to the park.',
    'A big dog sat on my hat.',
    'A little cat ate my cake.',
    'We went to the park.',
    'We like to sing and dance.',
    'I like to eat pizza.',
    'I like to read books.',
    'Brush your teeth before bed.',
    'Brush your teeth every day.',
    'Brush your hair.',
    'Happy birthday to you.',
    'Happy birthday to my dog.',
    'Happy birthday, little robot.',
    'Good night, moon.',
    'Good night, little cat.',
    'Good morning, robot.',
    'Peanut butter and jam.',
    'I like peanut butter on toast.',
    'The moon is big and round.',
    'The sun is hot and bright.',
    'The park is big and green.',
    'A robot can help you.',
  ];
  /** @typedef {Map<string, Map<string, number>>} Counts */
  /** @param {string} sentence */
  const tokenize = (sentence) => [
    ...sentence
      .toLowerCase()
      .replace(/[^a-z' ]+/g, ' ')
      .split(/\s+/)
      .filter(Boolean),
    END,
  ];
  /** @param {Counts} counts @param {string} key @param {string} next */
  const bump = (counts, key, next) => {
    let m = counts.get(key);
    if (!m) counts.set(key, (m = new Map()));
    m.set(next, (m.get(next) ?? 0) + 1);
  };
  const train = () => {
    /** @type {{ bi: Counts, tri: Counts }} */
    const model = { bi: new Map(), tri: new Map() };
    for (const s of STORY_SENTENCES) {
      const padded = [START, START, ...tokenize(s)];
      for (let i = 2; i < padded.length; i++) {
        bump(model.bi, padded[i - 1], padded[i]);
        bump(model.tri, `${padded[i - 2]} ${padded[i - 1]}`, padded[i]);
      }
    }
    return model;
  };
  /** @typedef {ReturnType<typeof train>} Model */
  /** @param {string[]} before @param {1 | 2} order */
  const contextOf = (before, order) => [START, START, ...before].slice(-order);
  /** @param {Model} model @param {string[]} before @param {1 | 2} order */
  const table = (model, before, order) => (order === 2 && model.tri.get(contextOf(before, 2).join(' '))) || model.bi.get(contextOf(before, 1)[0]);
  /** @param {Model} model @param {string[]} before @param {1 | 2} order */
  const contextUsed = (model, before, order) =>
    (order === 2 && model.tri.has(contextOf(before, 2).join(' ')) ? contextOf(before, 2) : contextOf(before, 1)).filter((w) => w !== START);
  /** @param {Model} model @param {string[]} before @param {1 | 2} order */
  const followers = (model, before, order) =>
    [...(table(model, before, order) ?? new Map()).entries()].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
  /** @param {Model} model @param {string[]} before @param {string} word @param {1 | 2} order */
  const countAfter = (model, before, word, order) => table(model, before, order)?.get(word.toLowerCase()) ?? 0;
  /** @param {string} w */
  const showWord = (w) => (w === 'i' ? 'I' : w);
  return { START, END, STORY_SENTENCES, tokenize, train, contextUsed, followers, countAfter, showWord };
})();

/** Copied from src/lib/sims/recommend.ts. */
const recommend = (() => {
  /** @type {Record<string, { word: string }>} */
  const TAGS = { animals: { word: 'animal' }, space: { word: 'space' }, sports: { word: 'sports' }, music: { word: 'music' }, cooking: { word: 'cooking' }, art: { word: 'art' } };
  const KINDS = Object.keys(TAGS);
  /** How many shows of each kind CATALOG holds. */
  const PER_KIND = 5;
  const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
  /** @param {string} tag */
  const tagWord = (tag) => TAGS[tag]?.word ?? tag;
  /** @param {number} n */
  const num = (n) => NUMBER[n] ?? String(n);
  /** @param {string} tag */
  const aShowOf = (tag) => {
    const w = tagWord(tag);
    return `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w} show`;
  };
  /** @typedef {{ title: string, tags: string[] }} Show */
  /** @param {Show[]} liked @param {Show} show */
  const rate = (liked, show) => {
    /** @type {Record<string, number>} */
    const counts = {};
    for (const s of liked) for (const t of new Set(s.tags)) counts[t] = (counts[t] ?? 0) + 1;
    /** @type {string | null} */
    let top = null;
    let topCount = 0;
    for (const [t, n] of Object.entries(counts)) {
      if (n > topCount) {
        top = t;
        topCount = n;
      }
    }
    /** @type {string | null} */
    let tag = null;
    let count = 0;
    for (const t of show.tags) {
      const n = counts[t] ?? 0;
      if (n > count) {
        tag = t;
        count = n;
      }
    }
    const verdict = count === 0 ? 'miss' : count >= topCount ? 'great' : 'close';
    return { verdict, tag, count, top, topCount };
  };
  /** @param {string} name @param {ReturnType<typeof rate>} r @param {Show} shown */
  const feedback = (name, r, shown) => {
    if (r.verdict === 'great' && r.tag) {
      const plural = r.count === 1 ? 'show' : 'shows';
      return `${name} liked ${num(r.count)} ${tagWord(r.tag)} ${plural}, so ${aShowOf(r.tag)} is a good guess!`;
    }
    if (r.verdict === 'close' && r.tag) {
      return `Good thinking! ${name} liked one ${tagWord(r.tag)} show. Which kind did ${name} like most?`;
    }
    const t = shown.tags[0];
    return `Hmm, ${name} didn't watch any ${t ? tagWord(t) : 'shows like that'} shows. Look at what ${name} liked!`;
  };
  /** The kinds on the shelf before anything is watched: bubbleShelf([], size, seed). @param {number} size @param {number} seed */
  const firstShelfKinds = (size, seed) => shuffled(KINDS, rng(seed)).slice(0, size);
  return { TAGS, KINDS, PER_KIND, NUMBER, tagWord, aShowOf, rate, feedback, firstShelfKinds };
})();

/** Data copied from the sims and parts the activities import (checked in variants.test.ts). */
export const COPIES = {
  /** PICTURES[name].label in src/lib/sims/pixels.ts */
  PICTURE_LABELS: /** @type {Record<string, string>} */ ({ apple: 'an apple', fish: 'a fish', cat: 'a cat' }),
  /** PAINT[n].name in src/lib/sims/pixels.ts */
  PAINT_NAMES: ['white', 'red', 'yellow', 'green', 'blue', 'black'],
  /** SHAPE_SCENE.shapes in src/lib/sims/pixels.ts */
  SHAPE_SCENE_SHAPES: /** @type {any[]} */ ([
    { rect: [0, 270, 600, 70], c: 1, corners: false, name: 'ground' },
    { circle: [535, 62, 38], c: 5, name: 'sun' },
    { rect: [40, 150, 120, 120], c: 2, name: 'square' },
    { poly: [[230, 270], [310, 135], [390, 270]], c: 3, name: 'triangle' },
    { poly: [[500, 128], [552, 192], [500, 256], [448, 192]], c: 4, name: 'kite' },
  ]),
  /** SOUND_KINDS in src/lib/sims/waves.ts */
  SOUND_KINDS: ['clap', 'whistle', 'drum', 'hum'],
  /** SCENES in src/lib/sims/denoise.ts */
  DENOISE_SCENES: ['house', 'cat'],
  /** HEADS, BODIES, LEGS, COLORS and NAMES in src/lib/activities/parts/monster.ts (ids, labels and sources) */
  MONSTER: {
    HEADS: [
      { id: 'cat', label: 'Cat ears', from: 'cat pictures' },
      { id: 'bug', label: 'Bug feelers', from: 'bug pictures' },
      { id: 'dragon', label: 'Dragon horns', from: 'dragon drawings' },
      { id: 'owl', label: 'Owl eyes', from: 'owl pictures' },
    ],
    BODIES: [
      { id: 'fluffy', label: 'Fluffy', from: 'sheep pictures' },
      { id: 'shell', label: 'Shell', from: 'turtle pictures' },
      { id: 'stripes', label: 'Stripes', from: 'tiger pictures' },
      { id: 'spots', label: 'Spots', from: 'leopard pictures' },
    ],
    LEGS: [
      { id: 'duck', label: 'Duck feet', from: 'duck pictures' },
      { id: 'ant', label: 'Ant legs', from: 'ant pictures' },
      { id: 'wheels', label: 'Wheels', from: 'car pictures' },
      { id: 'tentacles', label: 'Tentacles', from: 'octopus pictures' },
    ],
    COLORS: [
      { id: 'purple', label: 'Purple' },
      { id: 'green', label: 'Green' },
      { id: 'orange', label: 'Orange' },
      { id: 'blue', label: 'Blue' },
      { id: 'yellow', label: 'Yellow' },
      { id: 'pink', label: 'Pink' },
    ],
    NAMES: ['Zibble', 'Captain Fluff', 'Wobblebop', 'Sir Noodle', 'Pickles', 'Bloop'],
  },
  /** SCENES in src/lib/sims/detective.ts (what Bit says about each picture) */
  DETECTIVE_SCENES: [
    {
      id: 'cat',
      title: 'A cat at home',
      right: 'Yes, it’s fake! Real cats have four legs. This picture was made with AI.',
      spots: [
        { id: 'legs', clue: true, say: 'Six legs! Real cats have four legs.' },
        { id: 'clock', clue: true, say: 'The clock has squiggles, not numbers!' },
        { id: 'face', clue: false, say: 'The cat’s face looks okay.' },
        { id: 'window', clue: false, say: 'The window looks okay.' },
        { id: 'bowl', clue: false, say: 'The food bowl looks okay.' },
      ],
    },
    {
      id: 'park',
      title: 'A dog in the park',
      right: 'Yes! This is a real photo. Not every picture is fake!',
      spots: [
        { id: 'dog', clue: false, say: 'Four legs and one tail. The dog looks right!' },
        { id: 'sign', clue: false, say: 'The sign says PARK. The letters look right.' },
        { id: 'shadow', clue: false, say: 'The shadows point away from the sun. That looks right!' },
        { id: 'sun', clue: false, say: 'The sun looks okay.' },
      ],
    },
    {
      id: 'street',
      title: 'A bakery street',
      right: 'Yes, it’s fake! Melted letters and a wrong-way shadow are clues.',
      spots: [
        { id: 'sign', clue: true, say: 'The letters are melted and mixed up!' },
        { id: 'shadow', clue: true, say: 'This shadow points toward the sun! Shadows point away from it.' },
        { id: 'lamp', clue: false, say: 'The lamp looks okay. Its shadow points away from the sun.' },
        { id: 'person', clue: false, say: 'The person looks okay.' },
        { id: 'door', clue: false, say: 'The door looks okay.' },
      ],
    },
    {
      id: 'kitchen',
      title: 'Fruit in the kitchen',
      right: 'Yes! This is a real photo. Every part looks right.',
      spots: [
        { id: 'clock', clue: false, say: 'The clock has all its numbers. That looks right!' },
        { id: 'fruit', clue: false, say: 'The fruit looks right.' },
        { id: 'window', clue: false, say: 'The window looks okay.' },
        { id: 'cup', clue: false, say: 'One cup with one handle. That looks right!' },
      ],
    },
    {
      id: 'hand',
      title: 'Waving hello',
      right: 'Yes, it’s fake! Real hands have five fingers. AI can mix up hands.',
      spots: [
        { id: 'fingers', clue: true, say: 'Count the fingers: seven! Real hands have five.' },
        { id: 'balloon', clue: false, say: 'The balloon looks okay.' },
        { id: 'cupcake', clue: false, say: 'The cupcake looks okay.' },
        { id: 'sleeve', clue: false, say: 'The sleeve looks okay.' },
      ],
    },
  ],
  STORY_SENTENCES: ngram.STORY_SENTENCES,
  /** TAGS (words), KINDS, NUMBER and the number of CATALOG shows per kind in src/lib/sims/recommend.ts */
  RECOMMEND: { TAGS: recommend.TAGS, KINDS: recommend.KINDS, NUMBER: recommend.NUMBER, PER_KIND: recommend.PER_KIND },
};

/** The copied sim functions, so variants.test.ts can compare them with the originals. */
export const SIMS = { recipe, ngram, recommend };

// ---------------------------------------------------------------- one function per activity
// Each takes the step's props and returns every text Bit's live region can show.

/** SortGame.svelte @param {any} props */
function SortGame(props) {
  const bins = props.bins ?? [];
  const items = props.items ?? [];
  const out = ['Tap a card, then tap a basket. Or drag it!'];
  if (items.length) out.push('All sorted! You did it!');
  // The last card placed says "All sorted!" instead of its reason, but any card can go first.
  if (items.length > 1) for (const it of items) out.push(it.why ?? 'Yes!');
  if (bins.length > 1) out.push('Hmm, not that basket. Think again!');
  return out;
}

/** SandwichBot.svelte (and src/lib/sims/recipe.ts) @param {any} props */
function SandwichBot(props) {
  /** @type {any[]} */
  const steps = (props.steps ?? []).filter((/** @type {any} */ s) => s && s.id && s.text);
  const goal = props.goal ?? { text: 'sandwich', emoji: '🥪' };
  const start = (props.start ?? []).filter((/** @type {string} */ id) => steps.some((s) => s.id === id));
  const byId = new Map(steps.map((s) => [s.id, s]));
  const out = [
    start.length ? 'Here is my list. Press Run to see what I do!' : 'Tap the steps in order. I will do exactly what they say!',
    'All the steps are on my list. Press Run!',
    'Step sent back. Put it where it belongs!',
    'Empty list! Tap the steps in order.',
  ];
  // Adding a card (once every card is on the list it says "All the steps…" instead).
  for (let length = 1; length < steps.length; length++) for (const s of steps) out.push(`Step ${length}: ${byId.get(s.id)?.text}.`);
  // Running: every list of cards the child can make (any order, any number of cards).
  /** @param {string[]} list */
  const visit = (list) => {
    if (list.length) {
      const result = recipe.runRecipe(steps, list);
      for (let i = 0; i < result.failAt; i++) {
        const s = byId.get(list[i]);
        out.push(`Step ${i + 1}: ${s.done ?? s.text + '. Done!'}`);
      }
      if (result.status === 'oops') {
        const s = byId.get(list[result.failAt]);
        const tip = `What has to happen before step ${result.failAt + 1}? Fix the order, then Run again.`;
        out.push(region(recipe.oopsLine(s, result.missing), tip));
      } else if (result.status === 'short') {
        out.push(region(`I did every step on my list. But where is the ${goal.text.toLowerCase()}?`, 'Is a step missing? Add it and press Run again.'));
      } else {
        out.push(`Ta-da! ${goal.text}! I followed your steps exactly.`);
      }
    }
    for (const s of steps) if (!list.includes(s.id)) visit([...list, s.id]);
  };
  visit([]);
  return out;
}

/** GuideBit.svelte @param {any} props */
function GuideBit(props) {
  /** @type {{ grid: string[], program?: string[] }[]} */
  const authored = Array.isArray(props.levels) ? props.levels : [];
  const levels = authored.length ? authored : [{ grid: ['#####', '#B.G#', '#####'] }];
  const maxBlocks = props.maxBlocks ?? 12;
  const DIRS = ['up', 'right', 'down', 'left'];
  const PALETTE = ['left', 'up', 'down', 'right'];
  /** @type {Record<string, string>} */
  const NAMES = { up: 'Up', down: 'Down', left: 'Left', right: 'Right' };
  const out = [
    `I can hold ${maxBlocks} blocks. Try pressing Run!`,
    'Block taken out. New arrows go in its place.',
    'No blocks yet. Tap an arrow!',
    'All clear! Tap the arrows to plan my path.',
    'Here I go!',
    'I ran out of steps before the star. Add more arrows!',
    'I reached the star! Every maze is done. Your steps were exact!',
  ];
  levels.forEach((level, i) => {
    const hadPreset = (level.program ?? []).filter((d) => DIRS.includes(d)).length > 0;
    out.push(hadPreset ? 'Here are my steps. Press Run to test them!' : i === 0 ? 'Tap the arrows to plan my path to the star.' : 'A new maze! Plan my path to the star.');
    // Only the last maze says "Every maze is done".
    if (i < levels.length - 1) out.push(hadPreset ? 'You fixed the bug! I reached the star.' : 'I reached the star! Your program worked.');
  });
  // A new block can land anywhere from 1 to maxBlocks, and any block can be the one that bumps.
  for (let cursor = 1; cursor <= maxBlocks; cursor++) for (const d of PALETTE) out.push(`${NAMES[d]}! That's block ${cursor}.`);
  for (let stoppedAt = 0; stoppedAt < maxBlocks; stoppedAt++) out.push(`Oops! Block ${stoppedAt + 1} bumps me into a wall. Tap it to take it out.`);
  return out;
}

/** PixelZoom.svelte @param {any} props */
function PixelZoom(props) {
  const labels = COPIES.PICTURE_LABELS;
  /** @type {string[]} */
  const names = (props.pictures ?? [props.picture ?? 'apple']).filter((/** @type {string} */ n) => n in labels);
  if (!names.length) names.push('apple');
  const light = props.numbers === 'light';
  return [
    'From far away, the picture looks smooth.',
    'Keep zooming. What do you see?',
    "Look! It's made of tiny squares called pixels.",
    light ? 'Each pixel has a number: how light it is. 0 is dark, 9 is light.' : 'Each pixel has a number. The number means a colour.',
    ...names.map((n) => `To a computer, ${labels[n]} is just a grid of numbers!`),
  ];
}

/** PixelPainter.svelte @param {any} props */
function PixelPainter(props) {
  const PAINT = COPIES.PAINT_NAMES.map((name) => ({ name }));
  const SIZE = 8;
  // parseTarget() in src/lib/sims/pixels.ts
  const target = Array.isArray(props.target)
    ? Array.from({ length: SIZE }, (_, y) =>
        Array.from({ length: SIZE }, (_, x) => {
          const n = Number((props.target[y] ?? '')[x]);
          return Number.isInteger(n) && n >= 0 && n < PAINT.length ? n : 0;
        }),
      )
    : null;
  const goal = props.goal ?? 10;
  /** @type {number[]} */
  const offered = (Array.isArray(props.colors) ? props.colors : PAINT.map((_, i) => i)).filter((/** @type {number} */ c) => PAINT[c]);
  if (!offered.includes(0)) offered.unshift(0);
  const Name = (/** @type {number} */ c) => PAINT[c].name[0].toUpperCase() + PAINT[c].name.slice(1);
  const out = [target ? 'Copy the picture! Watch the numbers as you paint.' : 'Paint anything you like! Watch the numbers change.'];
  for (const c of offered) out.push(c === 0 ? 'White is 0. Use it to rub out a square.' : `Now painting ${PAINT[c].name}: number ${c}.`);
  if (target) {
    out.push('It matches! You made a picture out of numbers.', 'One square is not in the picture. Paint it 0 (white) to rub it out.');
    // Painting with no square wrong: a colour that is in the picture, or rubbing out.
    for (const brush of offered) if (brush === 0 || target.flat().includes(brush)) out.push(`${Name(brush)} is number ${brush} to the computer.`);
  } else {
    out.push('Look at all those numbers! That is your picture to a computer.');
    for (const brush of offered) {
      // A colour leaves 1 to goal−1 squares to go; rubbing out (0) leaves 2 to goal.
      const [least, most] = brush === 0 ? [2, goal] : [1, goal - 1];
      for (let left = least; left <= most; left++) out.push(`${Name(brush)} is number ${brush}. Paint ${left} more!`);
    }
  }
  return out;
}

/** cornersOf() in src/lib/sims/pixels.ts @param {any} s @returns {number[][]} */
function cornersOf(s) {
  if (s.corners === false) return [];
  if ('rect' in s) {
    const [x, y, w, h] = s.rect;
    return [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ];
  }
  if ('poly' in s) return s.poly.map((/** @type {number[]} */ [x, y]) => [x, y]);
  return [];
}

/** ShapeHunt.svelte @param {any} props */
function ShapeHunt(props) {
  /** @type {any[]} */
  const shapes = Array.isArray(props.shapes) && props.shapes.length ? props.shapes : COPIES.SHAPE_SCENE_SHAPES;
  const total = shapes.reduce((n, s) => n + cornersOf(s).length, 0);
  const goal = Math.min(props.goal ?? total, total);
  const out = [
    'Corners are where two straight edges meet. Can you find them?',
    'No corner here. Look for a point where two edges meet.',
    'This is how I find edges: lines where one colour changes to another.',
    'Back to colours. The corners are in the same places!',
  ];
  if (total) out.push('You found that one already!');
  if (shapes.some((s) => 'circle' in s || 'ellipse' in s)) out.push('A circle has a smooth, round edge. It has no corners!');
  // Reaching the goal (the first time the count gets there) says this instead of the lines below.
  if (goal > 0) out.push(`You found ${goal} corners! Edges and corners help AI spot shapes.`);
  shapes.forEach((s) => {
    const mine = cornersOf(s).length;
    // A shape's last corner, unless that is always the goal-th corner found too.
    if (mine && !(goal === total && mine === total)) out.push(`That ${s.name ?? 'shape'} has ${mine} corners. You found them all!`);
  });
  // Any count up to total−1, from a shape with a corner still to find.
  if (shapes.some((s) => cornersOf(s).length >= 2)) for (let found = 1; found < total; found++) if (found !== goal) out.push(`A corner! ${found} found.`);
  return out;
}

/** SoundWaves.svelte @param {any} props */
function SoundWaves(props) {
  /** INFO in SoundWaves.svelte. @type {Record<string, { name: string, seen: string, hint: string }>} */
  const INFO = {
    clap: { name: 'clap', seen: 'A clap makes one quick, spiky burst!', hint: 'A clap is one quick burst. Look for the spiky one!' },
    whistle: { name: 'whistle', seen: 'A whistle makes smooth, even wiggles.', hint: 'A whistle is smooth. Look for even wiggles!' },
    drum: { name: 'drum', seen: 'A drum makes big, slow wiggles that fade away.', hint: 'A drum goes boom. Look for big, slow wiggles!' },
    hum: { name: 'hello hum', seen: 'A hello hum has bumpy wiggles in two parts: hel-lo!', hint: 'Hel-lo has two parts. Look for two bumpy humps!' },
  };
  const kinds = COPIES.SOUND_KINDS;
  /** @param {unknown} list @param {string[]} fallback */
  const known = (list, fallback) => {
    const ok = Array.isArray(list) ? list.filter((k) => kinds.includes(k)) : [];
    return ok.length ? ok : fallback;
  };
  const sounds = known(props.sounds, kinds);
  const rounds = known(props.rounds, ['whistle', 'clap', 'drum']);
  const out = [
    'Tap a sound to hear it and see its wave!',
    'Sounds are off, but you can still see each wave. Tap one!',
    'You can read sound waves! A computer reads them too, as lots of numbers.',
    'Tap any sound to see its wave again.',
    `Look at the shapes. Which one is the ${INFO[rounds[0]].name}?`,
  ];
  // Any sound can be the last one heard.
  for (const k of sounds) out.push(INFO[k].seen, `${INFO[k].seen} You saw every wave!`);
  rounds.forEach((target, round) => {
    if (sounds.some((k) => k !== target)) out.push(`Not that one. ${INFO[target].hint}`);
    if (round < rounds.length - 1) out.push(`Yes! ${INFO[target].seen}`);
    if (round > 0) out.push(`Which wave is the ${INFO[target].name}?`);
  });
  return out;
}

/** WakeWordGame.svelte @param {any} props */
function WakeWordGame(props) {
  const wakeWord = String(props.wakeWord ?? 'Hey Bit');
  /** @type {{ wake: boolean, why?: string }[]} */
  const phrases = props.phrases ?? [];
  const out = [`I'm in sleep mode. Only my wake word, “${wakeWord}”, should wake me!`];
  if (phrases.some((p) => p.wake)) out.push(`Look again! Did they say “${wakeWord}”?`);
  if (phrases.some((p) => !p.wake)) out.push(`Hmm. Is that exactly “${wakeWord}”? Look closely.`);
  // The last phrase says "All done!" instead of its reason.
  for (const phrase of phrases.slice(0, -1)) out.push(phrase.why ?? (phrase.wake ? "That's my wake word! I'm awake." : 'Right! That is not my wake word.'));
  if (phrases.length) out.push('All done! Voice helpers listen for one special word. Words that sound alike can trick them, so they make mistakes.');
  if (phrases.length > 1) out.push('Back to sleep mode… Zzz. What did they say next?');
  return out;
}

/** VoiceHelperSteps.svelte @param {any} props */
function VoiceHelperSteps(props) {
  /** @type {{ heard?: string }[]} */
  const requests = props.requests ?? [];
  // STAGES in VoiceHelperSteps.svelte, in order.
  const STAGES = [
    { id: 'wake', hint: 'First the helper has to wake up!' },
    { id: 'words', hint: 'Next it turns the sounds into words.' },
    { id: 'answer', hint: 'Now it can look for an answer.' },
    { id: 'voice', hint: 'Last, it says the answer out loud.' },
  ];
  const out = ['Which step comes first? Tap it!'];
  if (!requests.length) return out;
  out.push('It heard the wake word. Now it listens to the rest!', 'It found an answer. Now it needs to say it.');
  out.push('You helped with every question! That voice was made by a computer, not a person.');
  // A later step tapped too soon; with three steps done, no later step is left to tap.
  for (let done = 0; done < 3; done++) out.push(`Not yet! ${STAGES[done].hint}`);
  if (requests.some((r) => r.heard)) {
    out.push('The words are wrong! Ask the person to say it again first.');
    out.push('Oops! It heard a word wrong. Voice helpers can make mistakes.');
    out.push('They said it again, and this time it heard every word!');
  }
  if (requests.some((r) => !r.heard)) out.push('The sounds are now written words. That is speech to text!');
  if (requests.length > 1) out.push('It talked back! That voice is made by a computer, not a person.', 'A new question! Which step comes first?');
  return out;
}

/** FruitSorter.svelte @param {any} props */
function FruitSorter(props) {
  /** @type {string[]} */
  const pool = props.pool ?? ['apple:red', 'banana:yellow'];
  const count = props.count ?? 8;
  const completeAt = props.completeAt ?? 6;
  // makeBatch() in src/lib/sims/fruit.ts cycles through the pool.
  const kinds = new Set(Array.from({ length: count }, (_, i) => pool[i % pool.length].split(':')[0]));
  const out = [
    'Is this an apple or a banana? Teach me!',
    // Testing: which one Bit says depends on the examples taught; both are kept.
    'I got them all right! Your examples taught me well.',
    'Oops! I got one wrong. Why do you think that happened?',
  ];
  if (kinds.has('apple')) out.push('Look again! Apples are round.');
  if (kinds.has('banana')) out.push('Look again! Bananas are long and curvy.');
  if (count > 0) out.push('All taught! Now let’s test me on the mystery fruit.');
  for (let taught = 1; taught < count; taught++) {
    out.push(taught === completeAt ? 'Thanks! You can test me now, or teach me more first.' : ['Got it!', 'Thanks!', 'I’m learning!', 'Ooh, another one!'][taught % 4]);
  }
  return out;
}

/** ConfidenceZoom.svelte: its live region is the guess line, "Is it <b>a tomato</b>? 🍅". @param {any} props */
function ConfidenceZoom(props) {
  /** @type {string[]} */
  const out = [];
  for (const round of props.rounds ?? []) {
    // The slider goes from 0 to 100 in steps of 1.
    for (let look = 0; look <= 100; look++) {
      const stage = round.stages.find((/** @type {any} */ s) => look <= s.upTo) ?? round.stages.at(-1);
      const clear = look >= 100;
      out.push(`${clear ? "It's" : 'Is it'} ${stage.guess}${clear ? '!' : '?'}`);
    }
  }
  return out;
}

/** NextWordStory.svelte (and src/lib/sims/ngram.ts) @param {any} props */
function NextWordStory(props) {
  const { START, END, tokenize, contextUsed, followers, countAfter, showWord } = ngram;
  const model = ngram.train();
  const mode = props.mode === 'guess' ? 'guess' : 'story';
  const goal = Number(props.goal ?? 3);
  const maxWords = Number(props.maxWords ?? 14);
  const seed = Number(props.seed ?? 7);
  /** @type {{ start: string, options: { word: string }[] }[]} */
  const rounds = (props.rounds ?? []).map((/** @type {any} */ r) => ({ start: r.start, options: r.options.map((/** @type {any} */ o) => (typeof o === 'string' ? { word: o } : o)) }));
  const times = (/** @type {number} */ n) => (n === 0 ? 'never' : n === 1 ? '1 time' : `${n} times`);
  const quote = (/** @type {string[]} */ ws) => ws.map(showWord).join(' ');

  if (mode === 'guess') {
    const rand = rng(seed * 37 + 11);
    const roundOptions = rounds.map((r) => shuffled(r.options, rand));
    const out = ['What word comes next? Make your guess!'];
    if (rounds.length > 1) out.push('What word comes next this time?');
    rounds.forEach((r, round) => {
      const before = tokenize(r.start).slice(0, -1);
      const counts = roundOptions[round].map((o) => countAfter(model, before, o.word, 2));
      const topWord = roundOptions[round][counts.indexOf(Math.max(...counts))]?.word ?? '';
      const seen = quote(contextUsed(model, before, 2));
      const last = round === rounds.length - 1;
      const say = (/** @type {string} */ text) => (last ? `${text} You guess with patterns too!` : text);
      out.push(say(`We match! I saw “${topWord}” after “${seen}” ${times(Math.max(...counts))}.`));
      if (roundOptions[round].some((o) => o.word !== topWord)) out.push(say(`Good guess! But I saw “${topWord}” most after “${seen}”, so that is my guess.`));
    });
    return out;
  }

  const finish = (/** @type {string} */ text) => `${text} We built it from word patterns I counted.`;
  const out = ["Let's write a story! Pick a word to start.", 'Okay, pick a different word!', 'A new story! Pick a word to start.'];
  // Walk every story the cards allow (Bit's top 3 next words), one word at a time. Only the
  // last word matters for what comes next, so each step keeps the set of last words.
  let lastWords = new Set([START]);
  for (let words = 0; words < maxWords && lastWords.size; words++) {
    if (words >= goal) out.push(finish('The end!')); // the "The end" button
    /** @type {Set<string>} */
    const next = new Set();
    for (const last of lastWords) {
      const story = last === START ? [] : [last];
      const ctx = contextUsed(model, story, 1);
      const prev = ctx.length ? `“${quote(ctx)}”` : 'the start';
      for (const g of followers(model, story, 1).slice(0, 3)) {
        if (g.word === END) out.push(finish(`The end! I saw a full stop after ${prev} ${times(g.count)}.`));
        else if (words + 1 >= maxWords) out.push(finish('What a long story! Time for the end.'));
        else {
          out.push(`I saw “${showWord(g.word)}” after ${prev} ${times(g.count)}. What next?`);
          next.add(g.word);
        }
      }
    }
    lastWords = next;
  }
  return out;
}

/** SpotTheFib.svelte @param {any} props */
function SpotTheFib(props) {
  /** @type {{ answers: { fib?: boolean, why?: string }[] }[]} */
  const rounds = props.rounds ?? [];
  const out = ['One answer is made up. Can you spot the fib?'];
  if (rounds.length > 1) out.push('Here is a new question. Which answer is made up?');
  for (const r of rounds) {
    for (const a of r.answers) {
      out.push(a.fib ? ['You found the fib!', a.why].filter(Boolean).join(' ') : ['That one is true!', a.why, 'Look for the made-up one.'].filter(Boolean).join(' '));
    }
  }
  return out;
}

/** NoiseToPicture.svelte @param {any} props */
function NoiseToPicture(props) {
  /** @type {Record<string, string>} */
  const NAMES = { house: 'a house, a tree and the sun', cat: 'a cat face' };
  /** @type {string[]} */
  let scenes = Array.isArray(props.scenes) ? props.scenes.filter((/** @type {string} */ s) => COPIES.DENOISE_SCENES.includes(s)) : [];
  if (scenes.length === 0) scenes = ['house'];
  const steps = Math.max(3, Math.round(Number(props.steps ?? 10)));
  const out = [];
  for (let step = 0; step < steps; step++) {
    const f = step / steps;
    if (step === 0) out.push('This is just static: fuzzy dots. No picture yet!');
    else if (f < 0.35) out.push('Each step cleans up a little static.');
    else if (f < 0.7) out.push('Blurry shapes! Can you guess what it is?');
    else out.push('Almost there. It gets clearer each step!');
  }
  for (const scene of scenes) out.push(`Ta-da! It's ${NAMES[scene]}. Real AI tools learn shapes like these from lots of pictures.`);
  return out;
}

/** MixAMonster.svelte (and parts/monster.ts) */
function MixAMonster() {
  const { HEADS, BODIES, LEGS, COLORS, NAMES } = COPIES.MONSTER;
  const out = ['Pick parts I learned from lots of pictures!', 'Let’s mix a new one! Pick a head.'];
  for (const c of COLORS) out.push(`${c.label} it is!`);
  for (const part of [...HEADS, ...BODIES, ...LEGS]) out.push(`${part.label}! I learned that pattern from ${part.from}.`);
  for (const id of NAMES) out.push(`${id}? What a fun name! Now tap “Make my monster”.`, `Meet ${id}! I mixed patterns from lots of pictures to make something new.`);
  return out;
}

/** RoverRescue.svelte @param {any} props */
function RoverRescue(props) {
  const SENSES = ['clear', 'rock', 'flag'];
  const ACTIONS = ['forward', 'left', 'right', 'stop'];
  /** @type {Record<string, string[]>} */
  const CHOICES = { clear: ACTIONS, rock: ACTIONS, flag: ['forward', 'stop'] };
  /** @type {Record<string, { when: string, name: string }>} */
  const SENSE_LABEL = {
    clear: { when: 'the path is clear', name: 'a clear path' },
    rock: { when: 'a rock is ahead', name: 'rocks' },
    flag: { when: 'the flag is ahead', name: 'the flag' },
  };
  /** @type {Record<string, string>} */
  const ACTION_LABEL = { forward: 'Go', left: 'Turn left', right: 'Turn right', stop: 'Stop' };
  /** DEFAULT_RULES in src/lib/sims/grid.ts. @type {Record<string, string>} */
  const DEFAULT_RULES = { clear: 'forward', rock: 'forward', flag: 'forward' };
  /** @type {{ rules?: Record<string, string>, edit?: string[] }[]} */
  const authored = Array.isArray(props.levels) ? props.levels : [];
  const levels = authored.length ? authored : [{}];
  // (Not listed: "Hmm, try changing one rule at a time." only shows on a level that can't be
  // won, and src/lib/sims/grid.test.ts checks that every authored level can.)
  const out = [
    'Sense, think, act. Here I go!',
    'Stopped! Change a rule, then press Run again.',
    'Tip: try the glowing rule buttons!',
    'I reached the flag! Your rules worked every time.',
    'Bonk! My rule said go, but a rock was ahead. Pick a new rock rule!',
    "I'm going round in circles! Try a different turn.",
  ];
  if (levels.length > 1) out.push('I reached the flag! Sense, think, act, over and over.');
  /** A rule the rover can have on this level. @param {typeof levels[number]} level @param {string} s @param {string} a */
  const can = (level, s, a) => ((level.edit ?? ['rock']).includes(s) ? CHOICES[s].includes(a) : { ...DEFAULT_RULES, ...level.rules }[s] === a);
  if (levels.some((level) => can(level, 'flag', 'stop'))) out.push('I stopped right next to the flag! What should I do when I see it?');
  if (levels.some((level) => can(level, 'clear', 'stop') || can(level, 'rock', 'stop'))) out.push('I stopped, just like my rule said. But the flag is not here yet.');
  for (const level of levels) {
    const which = (level.edit ?? ['rock']).map((s) => SENSE_LABEL[s]?.name).filter(Boolean);
    out.push(`Pick my rule${which.length > 1 ? 's' : ''} for ${which.join(' and ')}. Then press Run!`);
    for (const s of (level.edit ?? ['rock']).filter((s) => SENSES.includes(s))) {
      for (const a of CHOICES[s]) out.push(`New rule: if ${SENSE_LABEL[s].when}, then ${ACTION_LABEL[a].toLowerCase()}.`);
    }
  }
  return out;
}

/** BeTheRecommender.svelte (and src/lib/sims/recommend.ts) @param {any} props */
function BeTheRecommender(props) {
  const { KINDS, PER_KIND, tagWord, aShowOf, rate, feedback, firstShelfKinds } = recommend;
  if (props.mode !== 'bubble') {
    /** @type {{ name: string, liked: any[] }[]} */
    const friends = props.friends ?? [];
    /** @type {any[]} */
    const shelf = props.shelf ?? [];
    const out = [`Look at what ${friends[0]?.name ?? 'each friend'} liked. Then pick a show!`];
    if (friends.length) out.push('Everyone got a good guess! Apps do this too: they look at what you liked before.');
    for (const f of friends) {
      out.push(`${f.name} already has a good show. You can pick another one!`, `What did ${f.name} like? Find a show like that!`);
      for (const s of shelf) out.push(feedback(f.name, rate(f.liked, s), s));
    }
    return out;
  }
  const size = props.size ?? 5;
  const seed = props.seed ?? 5;
  // Every kind can be watched (the shelf always mixes in other kinds, and "Try something
  // new" picks one), so every kind can turn into a bubble and be popped.
  const out = ['Pick any show you like. Let’s see what the app shows next!'];
  for (const kind of firstShelfKinds(size, seed)) out.push(`The app saw you watch ${aShowOf(kind)}. Now tap “More of the same”!`);
  // A bubble needs a whole shelf of one kind, and a kind has only PER_KIND shows.
  const bubbles = size > 1 && size <= PER_KIND;
  for (const kind of KINDS) {
    out.push(`You picked ${aShowOf(kind)}! The shelf changes with what you watch.`);
    // "More of the same": one more of that kind on the shelf (at least 3) until it is all one kind.
    for (let n = 3; n <= (bubbles ? size - 1 : PER_KIND); n++) out.push(`Look! Now ${n} of ${size} shows are ${tagWord(kind)} shows.`);
    if (bubbles) {
      out.push(`Every show is ${aShowOf(kind)} now! This is a filter bubble. Try something new!`);
      out.push(`It's all ${tagWord(kind)} shows now. Try something new to pop the bubble!`);
      out.push(`Pop! You tried ${aShowOf(kind)}. Now the shelf has lots of kinds again!`);
      out.push(`Pop! You tried ${aShowOf(kind)}. You popped the bubble again!`);
    }
  }
  return out;
}

/** RealOrFake.svelte (and src/lib/sims/detective.ts) @param {any} props */
function RealOrFake(props) {
  const all = COPIES.DETECTIVE_SCENES;
  const byId = (/** @type {string} */ id) => all.find((s) => s.id === id);
  const scenes = /** @type {typeof all} */ (/** @type {string[] | undefined} */ (props.scenes)?.map(byId).filter(Boolean) ?? all);
  const out = [
    'Tap anything that looks strange. Then decide: real or fake?',
    'That part looks okay to me. Keep looking!',
    'That part looks okay.',
    'Good idea! When you’re not sure, ask a grown-up. Let’s look closer together.',
  ];
  const isFake = (/** @type {typeof all[number]} */ scene) => scene.spots.some((s) => s.clue);
  if (scenes.some(isFake)) out.push('Look closer! Something in this picture looks strange.');
  if (scenes.some((scene) => !isFake(scene))) out.push('Hmm, I can’t find any clues here. Not every picture is fake!');
  scenes.forEach((scene, index) => {
    for (const s of scene.spots) out.push(s.say, ...(s.clue ? [`A clue! ${s.say}`] : []));
    // The last picture adds the reminder (it is decided once).
    out.push(index === scenes.length - 1 ? `${scene.right} Great detective work! If you’re ever not sure, ask a grown-up.` : scene.right);
    if (index > 0) out.push(`Picture ${index + 1}: ${scene.title}. Look closely!`);
  });
  return out;
}

/** HelperTown.svelte @param {any} props */
function HelperTown(props) {
  /** @type {{ name: string }[]} */
  const places = props.places ?? [];
  const completeAt = Math.min(props.completeAt ?? 4, places.length);
  const out = ['Tap a place on the map. Let’s find the AI helpers!'];
  if (places.length) out.push('You visited the whole town! AI helps in lots of places, and people check its work.');
  for (const p of places) out.push(`Back at the ${p.name.toLowerCase()}. People check the AI here too.`);
  // Visiting the n-th new place (the last place says "the whole town" instead).
  for (let n = 1; n < places.length; n++) {
    const left = completeAt - n;
    if (n === completeAt) out.push(`You found ${n} AI helpers! You can keep exploring if you like.`);
    else out.push(left > 0 ? `That’s ${n}! Visit ${left} more place${left === 1 ? '' : 's'}.` : `That’s ${n} places! AI is a helper, and people stay in charge.`);
  }
  return out;
}

/** UpgradeLoop.svelte @param {any} props */
function UpgradeLoop(props) {
  const count = Math.max(3, Math.min(6, props.robots ?? 6));
  const perRun = Math.min(props.mistakesPerRun ?? 2, count - 1);
  const out = [
    'Robot 1 can help build Robot 2. Add human checks, then tap Build!',
    'Every robot got better, and people caught every mistake. People stay in charge!',
    'New game! The sneaky mistakes may come at new steps. Where will you add checks?',
  ];
  // Checks can be added to (or taken off) any robot still to be built.
  for (let n = 2; n <= count; n++) out.push(`A person will check Robot ${n} before it starts work.`, `No check on Robot ${n}. Is that okay?`);
  // Building Robot n. Each new game moves the mistakes, so any build can have one. The last
  // build's line is replaced at once by the summary, so it is never heard.
  for (let n = 2; n < count; n++) {
    if (perRun > 0) {
      out.push(`A person checked Robot ${n} and caught a sneaky mistake! Fixed.`);
      out.push(`Oops! A tiny mistake got into Robot ${n}. The robots after it will copy it.`);
    }
    if (perRun < count - 1) {
      if (perRun > 0 && n > 2) out.push(`Robot ${n} is better, but it copied the old mistake.`);
      out.push(`Robot ${n} is a bit better. A person checked it: all good!`, `Robot ${n - 1} helped build Robot ${n}. It’s a bit better!`);
    }
  }
  for (let snuckIn = 1; snuckIn <= perRun; snuckIn++) {
    out.push(`${snuckIn === 1 ? 'A mistake' : `${snuckIn} mistakes`} got through. Mistakes can come at any step. Add more checks and play again!`);
  }
  return out;
}

/** DreamHelper.svelte @param {any} props */
function DreamHelper(props) {
  /** @type {{ key: string, say?: string, options: { text: string }[] }[]} */
  const steps = props.steps ?? [];
  const out = ['Let’s design an AI helper. You choose everything!', 'Let’s make another helper!'];
  if (steps.length > 1) out.push('You can change your choice.');
  for (const step of steps.slice(0, -1)) out.push(step.say ?? 'Good choice!');
  const nameIndex = steps.findIndex((s) => s.key === 'name');
  const names = nameIndex >= 0 ? steps[nameIndex].options.map((o) => o.text) : ['My helper'];
  if (steps.length) for (const helperName of names) out.push(`Meet ${helperName}! A helpful tool, designed by you. People stay in charge.`);
  return out;
}

/** @type {Record<string, (props: any) => string[]>} */
export const ACTIVITIES = {
  SortGame,
  SandwichBot,
  GuideBit,
  PixelZoom,
  PixelPainter,
  ShapeHunt,
  SoundWaves,
  WakeWordGame,
  VoiceHelperSteps,
  FruitSorter,
  ConfidenceZoom,
  NextWordStory,
  SpotTheFib,
  NoiseToPicture,
  MixAMonster,
  RoverRescue,
  BeTheRecommender,
  RealOrFake,
  HelperTown,
  UpgradeLoop,
  DreamHelper,
};

// ---------------------------------------------------------------- entry points

/**
 * The activity steps of the Tier 1 lessons in the content bundle.
 * @param {any} bundle content-dist/content.json
 * @returns {{ component: string, props: any }[]}
 */
export function tier1Activities(bundle) {
  /** @type {Set<string>} */
  const worlds = new Set(bundle.modules.filter((/** @type {any} */ m) => m.tier === 1).map((/** @type {any} */ m) => m.id));
  return bundle.lessons
    .filter((/** @type {any} */ l) => worlds.has(l.moduleId))
    .flatMap((/** @type {any} */ l) => l.steps.filter((/** @type {any} */ s) => s.type === 'activity'))
    .map((/** @type {any} */ s) => ({ component: s.component, props: s.props ?? {} }));
}

/**
 * Every line Bit can say in each Tier 1 activity, as it is spoken (cleaned, no repeats).
 * Components without a function in ACTIVITIES are left out.
 * @param {any} bundle content-dist/content.json
 * @returns {Map<string, string[]>} component → lines
 */
export function variantsByComponent(bundle) {
  /** @type {Map<string, Set<string>>} */
  const found = new Map();
  for (const { component, props } of tier1Activities(bundle)) {
    const lines = ACTIVITIES[component]?.(props);
    if (!lines) continue;
    const set = found.get(component) ?? found.set(component, new Set()).get(component);
    for (const line of lines) if (cleanSpeech(line)) set?.add(cleanSpeech(line));
  }
  return new Map([...found].map(([c, set]) => [c, [...set].sort()]));
}

/**
 * Every distinct text Bit's reply can take in the Tier 1 activities.
 * @param {any} bundle content-dist/content.json
 * @returns {string[]}
 */
export function activityVariants(bundle) {
  return [...new Set([...variantsByComponent(bundle).values()].flat())].sort();
}
