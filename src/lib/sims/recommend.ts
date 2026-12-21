// "Why Did It Pick That?" (World 10): a tiny, transparent recommender.
// Shows have simple tags (animals, space…). A good guess shares the tag a friend
// liked most; the "bubble" shelf shows more and more of whatever was just watched.

import { rng } from './random';

export type Show = { title: string; emoji: string; tags: string[] };
export type Verdict = 'great' | 'close' | 'miss';
export type Rating = {
  verdict: Verdict;
  /** The show's tag that best matches what was liked (null when nothing matches). */
  tag: string | null;
  /** How many liked shows have that tag. */
  count: number;
  /** The kind of show liked most, and how many. */
  top: string | null;
  topCount: number;
};

/** Kid words and an emoji for every tag. */
export const TAGS: Record<string, { word: string; emoji: string }> = {
  animals: { word: 'animal', emoji: '🐾' },
  space: { word: 'space', emoji: '🚀' },
  sports: { word: 'sports', emoji: '⚽' },
  music: { word: 'music', emoji: '🎵' },
  cooking: { word: 'cooking', emoji: '🍳' },
  art: { word: 'art', emoji: '🎨' },
};

export const tagWord = (tag: string) => TAGS[tag]?.word ?? tag;
export const tagEmoji = (tag: string) => TAGS[tag]?.emoji ?? '🏷️';

/** How many liked shows carry each tag. */
export function tagCounts(liked: Show[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const s of liked) for (const t of new Set(s.tags)) counts[t] = (counts[t] ?? 0) + 1;
  return counts;
}

/** Rates one suggestion against what a friend liked before. */
export function rate(liked: Show[], show: Show): Rating {
  const counts = tagCounts(liked);
  let top: string | null = null;
  let topCount = 0;
  for (const [t, n] of Object.entries(counts)) {
    if (n > topCount) {
      top = t;
      topCount = n;
    }
  }
  let tag: string | null = null;
  let count = 0;
  for (const t of show.tags) {
    const n = counts[t] ?? 0;
    if (n > count) {
      tag = t;
      count = n;
    }
  }
  const verdict: Verdict = count === 0 ? 'miss' : count >= topCount ? 'great' : 'close';
  return { verdict, tag, count, top, topCount };
}

/** The best shows on a shelf for a friend (every show tied for the best match). */
export function bestPicks(liked: Show[], shelf: Show[]): Show[] {
  return shelf.filter((s) => rate(liked, s).verdict === 'great');
}

const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const num = (n: number) => NUMBER[n] ?? String(n);
/** "a space show", "an animal show". */
export const aShowOf = (tag: string) => {
  const w = tagWord(tag);
  return `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w} show`;
};

/** Bit's line after a suggestion: kind, and always says why. */
export function feedback(name: string, r: Rating, shown: Show): string {
  if (r.verdict === 'great' && r.tag) {
    const plural = r.count === 1 ? 'show' : 'shows';
    return `${name} liked ${num(r.count)} ${tagWord(r.tag)} ${plural}, so ${aShowOf(r.tag)} is a good guess!`;
  }
  if (r.verdict === 'close' && r.tag) {
    return `Good thinking! ${name} liked one ${tagWord(r.tag)} show. Which kind did ${name} like most?`;
  }
  const t = shown.tags[0];
  return `Hmm, ${name} didn't watch any ${t ? tagWord(t) : 'shows like that'} shows. Look at what ${name} liked!`;
}

// ---------------------------------------------------------------- the bubble

/** A built-in catalogue for the bubble shelf: five shows of every kind. */
export const CATALOG: Show[] = [
  ...[
    ['Puppy School', '🐶'],
    ['Penguin Party', '🐧'],
    ['Lion Cubs', '🦁'],
    ['Ocean Friends', '🐬'],
    ['Farm Babies', '🐣'],
  ].map(([title, emoji]) => ({ title, emoji, tags: ['animals'] })),
  ...[
    ['Moon Trip', '🌙'],
    ['Rocket Club', '🚀'],
    ['Star Hunt', '⭐'],
    ['Planet Pals', '🪐'],
    ['Comet Chase', '☄️'],
  ].map(([title, emoji]) => ({ title, emoji, tags: ['space'] })),
  ...[
    ['Soccer Stars', '⚽'],
    ['Swim Fast', '🏊'],
    ['Bike Race', '🚴'],
    ['Hoop Time', '🏀'],
    ['Big Jump', '🤸'],
  ].map(([title, emoji]) => ({ title, emoji, tags: ['sports'] })),
  ...[
    ['Drum Fun', '🥁'],
    ['Sing Along', '🎤'],
    ['Piano Pals', '🎹'],
    ['Band Camp', '🎺'],
    ['Dance Beat', '💃'],
  ].map(([title, emoji]) => ({ title, emoji, tags: ['music'] })),
  ...[
    ['Pizza Night', '🍕'],
    ['Cake Lab', '🎂'],
    ['Soup Pot', '🍲'],
    ['Pancake Flip', '🥞'],
    ['Taco Time', '🌮'],
  ].map(([title, emoji]) => ({ title, emoji, tags: ['cooking'] })),
  ...[
    ['Paint Splash', '🎨'],
    ['Crayon Town', '🖍️'],
    ['Draw a Dragon', '🐉'],
    ['Craft Club', '✂️'],
    ['Colour Lab', '🌈'],
  ].map(([title, emoji]) => ({ title, emoji, tags: ['art'] })),
];

export const KINDS = Object.keys(TAGS);
const kindOf = (s: Show) => s.tags[0];
const ofKind = (kind: string) => CATALOG.filter((s) => kindOf(s) === kind);

/** The kind of the last show watched, and how many of that kind were watched in a row. */
export function streak(watched: Show[]): { kind: string | null; n: number } {
  const last = watched.at(-1);
  if (!last) return { kind: null, n: 0 };
  let n = 0;
  for (let i = watched.length - 1; i >= 0 && kindOf(watched[i]) === kindOf(last); i--) n++;
  return { kind: kindOf(last), n };
}

/**
 * What a "more of the same" app puts on the shelf: one more slot of the kind you
 * keep watching for every show in a row, the rest filled with other kinds.
 */
export function bubbleShelf(watched: Show[], size: number, seed: number): Show[] {
  const { kind, n } = streak(watched);
  const rand = rng(seed + watched.length * 131);
  const same = kind ? Math.min(size, n + 1) : 0;
  const shelf: Show[] = [];
  if (kind) {
    const pool = ofKind(kind);
    const unseen = pool.filter((s) => !watched.includes(s));
    const order = [...unseen, ...pool.filter((s) => watched.includes(s))];
    shelf.push(...order.slice(0, same));
  }
  const others = KINDS.filter((k) => k !== kind);
  // Seeded shuffle of the other kinds, then one show from each.
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  for (const k of others) {
    if (shelf.length >= size) break;
    const pool = ofKind(k);
    shelf.push(pool[Math.floor(rand() * pool.length)]);
  }
  return shelf;
}

/** Every show on the shelf is the same kind: a filter bubble. */
export const isBubble = (shelf: Show[]) => shelf.length > 1 && shelf.every((s) => kindOf(s) === kindOf(shelf[0]));

/** The next show of the same kind that hasn't been watched yet (or the first, if all have). */
export function moreOfTheSame(watched: Show[]): Show | null {
  const { kind } = streak(watched);
  if (!kind) return null;
  const pool = ofKind(kind);
  return pool.find((s) => !watched.includes(s)) ?? pool[0];
}

/** A show of a kind not watched for a while: the first kind (in a seeded order) least seen. */
export function somethingNew(watched: Show[], seed: number): Show {
  const { kind } = streak(watched);
  const rand = rng(seed * 7 + watched.length);
  const seen = (k: string) => watched.filter((s) => kindOf(s) === k).length;
  const candidates = KINDS.filter((k) => k !== kind);
  const least = Math.min(...candidates.map(seen));
  const options = candidates.filter((k) => seen(k) === least);
  const k = options[Math.floor(rand() * options.length)];
  const pool = ofKind(k);
  return pool.find((s) => !watched.includes(s)) ?? pool[0];
}
