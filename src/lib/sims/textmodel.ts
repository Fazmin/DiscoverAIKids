// Lab 8 "Language Machines": a tiny next-token model for Innovators. It counts which
// token followed the previous one or two tokens in its training text (an n-gram model,
// built with World 7's counter in ./ngram), turns those counts into probabilities,
// reshapes them with a temperature, and samples one token at a time. Real language
// models predict the next token too, but with a neural network that looks at thousands
// of tokens of context instead of a table of counts.

import { END, followers, train, type Model } from './ngram';
import { rng } from './random';

export { END };

/** "Pre-training" text: short, kid-safe sentences with lots of shared patterns. */
export const BASE_TEXT: string[] = [
  'The moon goes around the earth.',
  'The earth goes around the sun.',
  'The sun is a star.',
  'The sun is very hot.',
  'The moon is made of rock.',
  'The moon has no air.',
  'Mars is a red planet.',
  'Mars has two small moons.',
  'Jupiter is the biggest planet.',
  'A planet goes around a star.',
  'A whale is a mammal.',
  'A whale lives in the sea.',
  'A shark is a fish.',
  'A shark lives in the sea.',
  'A dolphin is a mammal.',
  'A dolphin is very clever.',
  'An octopus has eight arms.',
  'An octopus is very clever.',
  'A spider has eight legs.',
  'A cat has four legs.',
  'A dog has four legs.',
  'The dog likes to run in the park.',
  'The cat likes to sleep in the sun.',
  'The cat sat on the mat.',
  'The dog sat on the rug.',
  'We like to play in the park.',
  'We like to read books.',
  'I like to read about space.',
  'I like to play football.',
  'Rain falls from the clouds.',
  'Snow falls in the winter.',
  'The sky is blue today.',
  'The sea is blue and deep.',
  'Plants need water and light.',
  'Plants make food from light.',
  'Bees make honey.',
  'Bees help plants grow.',
  'A robot can follow a plan.',
  'A robot can help in a factory.',
  'A computer can follow a program.',
  'Water boils at one hundred degrees.',
  'Water freezes at zero degrees.',
  'The park is big and green.',
  'The library is quiet.',
  'The library has many books.',
];

/** "Fine-tuning" packs: a little extra text in one style, added on top of the base. */
export type PackKey = 'pirate' | 'weather' | 'chef';
export const PACKS: Record<PackKey, { name: string; emoji: string; text: string[] }> = {
  pirate: {
    name: 'Pirate log',
    emoji: '🏴‍☠️',
    text: [
      'The captain sails the ship across the sea.',
      'The captain found the treasure.',
      'The ship is fast and the sea is rough.',
      'The crew likes to sing on the ship.',
      'The parrot sat on the captain.',
      'We found gold on the island.',
      'The treasure is buried on the island.',
      'The crew sails at dawn.',
    ],
  },
  weather: {
    name: 'Weather report',
    emoji: '⛅',
    text: [
      'Today will be sunny and warm.',
      'Tomorrow will be cloudy with rain.',
      'The rain will stop in the evening.',
      'The wind will be strong near the sea.',
      'The sky will be clear tonight.',
      'The sun will shine all day.',
      'Snow will fall in the hills.',
      'Tomorrow will be cold and windy.',
    ],
  },
  chef: {
    name: 'Recipe book',
    emoji: '🍳',
    text: [
      'Mix the flour and the sugar.',
      'Add the eggs and the milk.',
      'Bake the cake for thirty minutes.',
      'The cake is sweet and soft.',
      'Stir the soup and add the salt.',
      'The soup is hot.',
      'Cut the bread into slices.',
      'Mix the batter until it is smooth.',
    ],
  },
};
export const PACK_KEYS = Object.keys(PACKS) as PackKey[];

/** Splits typed text into sentences (at . ! ? or a new line). Kept in memory only. */
export function sentencesOf(text: string): string[] {
  return text
    .split(/[.!?\n]+/)
    .map((s) => s.trim())
    .filter((s) => /[a-z]/i.test(s))
    .map((s) => `${s}.`);
}

export type TextModel = { model: Model; vocab: string[]; ids: Map<string, number>; sentences: number; pairs: number };

/** Trains on the base text plus any extra sentences. */
export function buildModel(extra: string[] = []): TextModel {
  const all = [...BASE_TEXT, ...extra];
  const model = train(all);
  const vocab: string[] = [];
  const ids = new Map<string, number>();
  for (const s of model.sentences)
    for (const w of s)
      if (!ids.has(w)) {
        ids.set(w, vocab.length);
        vocab.push(w);
      }
  let pairs = 0;
  for (const m of model.bi.values()) for (const c of m.values()) pairs += c;
  return { model, vocab, ids, sentences: all.length, pairs };
}

export type Token = { text: string; id: number | null };

/** Tokenises typed text the way this model does: lower-case words, plus "." as its own token. */
export function tokenise(tm: TextModel, text: string): Token[] {
  const words = text
    .toLowerCase()
    .replace(/[.!?]+/g, ' . ')
    .replace(/[^a-z'. ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return words.map((w) => ({ text: w, id: tm.ids.get(w) ?? null }));
}

export type Option = { word: string; count: number; p: number };

/**
 * Next-token probabilities after `before`, reshaped by temperature T:
 * p ∝ count^(1/T). T = 1 uses the counts as they are; low T sharpens towards the most
 * common token; high T flattens towards "anything goes".
 */
export function nextOptions(tm: TextModel, before: string[], T: number, order: 1 | 2 = 2): Option[] {
  const f = followers(tm.model, before, order);
  if (f.length === 0) return [];
  const t = Math.max(0.05, T);
  const max = Math.max(...f.map((g) => g.count));
  const ws = f.map((g) => Math.exp(Math.log(g.count / max) / t));
  const z = ws.reduce((a, b) => a + b, 0);
  return f.map((g, i) => ({ word: g.word, count: g.count, p: ws[i] / z }));
}

/** Picks one option at random, in proportion to its probability. */
export function sample(options: Option[], rand: () => number): Option | null {
  if (options.length === 0) return null;
  let u = rand();
  for (const o of options) {
    u -= o.p;
    if (u <= 0) return o;
  }
  return options[options.length - 1];
}

/** Continues `prompt` one token at a time until "." or `max` tokens. */
export function generate(tm: TextModel, prompt: string[], T: number, seed: number, max = 14, order: 1 | 2 = 2): string[] {
  const rand = rng(seed);
  const out: string[] = [];
  for (let i = 0; i < max; i++) {
    const pick = sample(nextOptions(tm, [...prompt, ...out], T, order), rand);
    if (!pick) break;
    out.push(pick.word);
    if (pick.word === END) break;
  }
  return out;
}

/** Joins tokens back into text: "." sticks to the word before it. */
export function joinTokens(tokens: string[]): string {
  return tokens
    .map((t) => (t === 'i' ? 'I' : t))
    .join(' ')
    .replace(/ \./g, '.');
}

/** Whether a generated sentence appears word for word in the training text. */
export function isCopied(tm: TextModel, tokens: string[]): boolean {
  const s = tokens.join(' ');
  return tm.model.sentences.some((t) => t.join(' ').includes(s));
}

// ---------------------------------------------------------------- attention

/**
 * Attention Highlighter: hand-written weights (an illustration, not a trained model).
 * Given the authored weights for one word (word index → weight), spreads what is left
 * over evenly across the other words so the row adds up to 1, as a real attention row
 * does.
 */
export function attentionRow(n: number, authored: Record<number, number>): number[] {
  const row = new Array<number>(n).fill(0);
  const set = new Set<number>();
  let used = 0;
  for (const [k, v] of Object.entries(authored)) {
    const i = Number(k);
    if (!Number.isInteger(i) || i < 0 || i >= n) continue;
    row[i] = Math.max(0, v);
    used += row[i];
    set.add(i);
  }
  const free = n - set.size;
  if (used >= 1 || free === 0) return used > 0 ? row.map((v) => v / used) : row.fill(1 / n);
  const rest = (1 - used) / free;
  return row.map((v, i) => (set.has(i) ? v : rest));
}

/** Splits a sentence into the words shown as buttons (punctuation stays attached). */
export const wordsOf = (sentence: string) => sentence.split(/\s+/).filter(Boolean);

/** A word without its punctuation, lower-case: how YAML refers to it. */
export const bare = (w: string) => w.toLowerCase().replace(/[^a-z'0-9-]/g, '');
