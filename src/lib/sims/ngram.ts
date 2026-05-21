// World 7 "Chatting with Computers": a tiny word-pattern model. It only counts which
// word came after which in a small, hand-picked set of kid-safe sentences, then
// guesses the next word from those counts. Real chatbots do something like this with
// far more writing and far cleverer maths.

export const START = '<s>';
export const END = '.';

/** The writing Bit "read": short, silly, kid-safe sentences with lots of shared patterns. */
export const STORY_SENTENCES: string[] = [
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

type Counts = Map<string, Map<string, number>>;

export type Model = {
  /** word → next word → how many times */
  bi: Counts;
  /** "word word" → next word → how many times */
  tri: Counts;
  sentences: string[][];
};

export type Guess = { word: string; count: number };

/** Lower-case words, with a "." at the end of the sentence. */
export function tokenize(sentence: string): string[] {
  const words = sentence
    .toLowerCase()
    .replace(/[^a-z' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return [...words, END];
}

function bump(counts: Counts, key: string, next: string) {
  let m = counts.get(key);
  if (!m) counts.set(key, (m = new Map()));
  m.set(next, (m.get(next) ?? 0) + 1);
}

export function train(sentences: string[] = STORY_SENTENCES): Model {
  const model: Model = { bi: new Map(), tri: new Map(), sentences: [] };
  for (const s of sentences) {
    const words = tokenize(s);
    model.sentences.push(words);
    const padded = [START, START, ...words];
    for (let i = 2; i < padded.length; i++) {
      bump(model.bi, padded[i - 1], padded[i]);
      bump(model.tri, `${padded[i - 2]} ${padded[i - 1]}`, padded[i]);
    }
  }
  return model;
}

/** Turns what came before into the words the model looks at. `order` 1: one word; 2: two words. */
export function contextOf(before: string[], order: 1 | 2 = 1): string[] {
  const padded = [START, START, ...before];
  return padded.slice(-order);
}

function table(model: Model, before: string[], order: 1 | 2): Map<string, number> | undefined {
  if (order === 2) {
    const two = model.tri.get(contextOf(before, 2).join(' '));
    if (two) return two;
  }
  return model.bi.get(contextOf(before, 1)[0]);
}

/** The words the model really looked at (it falls back to one word if two were never seen). */
export function contextUsed(model: Model, before: string[], order: 1 | 2 = 1): string[] {
  const words = order === 2 && model.tri.has(contextOf(before, 2).join(' ')) ? contextOf(before, 2) : contextOf(before, 1);
  return words.filter((w) => w !== START);
}

/** Every word seen next, most often first (ties keep the order they were first seen). */
export function followers(model: Model, before: string[], order: 1 | 2 = 1): Guess[] {
  const m = table(model, before, order);
  if (!m) return [];
  return [...m.entries()].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count);
}

/** Bit's top guesses for the next word. */
export function topGuesses(model: Model, before: string[], k = 3, order: 1 | 2 = 1): Guess[] {
  return followers(model, before, order).slice(0, k);
}

/** How many times `word` came right after these words. */
export function countAfter(model: Model, before: string[], word: string, order: 1 | 2 = 1): number {
  return table(model, before, order)?.get(word.toLowerCase()) ?? 0;
}

/** Sentences where `word` came right after the context: where a guess came from. */
export function examplesOf(model: Model, before: string[], word: string, order: 1 | 2 = 1, max = 2): string[] {
  const ctx = contextOf(before, order);
  const found: string[] = [];
  for (const s of model.sentences) {
    const padded = [START, START, ...s];
    for (let i = 2; i < padded.length; i++) {
      const match = padded[i] === word && ctx.every((c, j) => padded[i - ctx.length + j] === c);
      if (match) {
        found.push(storyText(s));
        break;
      }
    }
    if (found.length >= max) break;
  }
  return found;
}

/** How a word is shown: "i" becomes "I". */
export const showWord = (w: string) => (w === 'i' ? 'I' : w);

/** Words back into a sentence: a capital letter at the start and the "." stuck to the end. */
export function storyText(words: string[]): string {
  let out = '';
  for (const w of words) {
    if (w === END) out += '.';
    else out += (out ? ' ' : '') + showWord(w);
  }
  out = out.trim();
  return out ? out[0].toUpperCase() + out.slice(1) : '';
}
