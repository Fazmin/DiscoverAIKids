// Word Map (Lab 3): a simplified 2-D "embedding" of about 60 everyday words, with
// hand-authored coordinates (0..100 on each axis) made for this lesson. Words with
// similar meanings sit close together. Three words with two meanings sit between
// groups. Real embeddings are learned from text and have hundreds of dimensions.

export type Group = 'animals' | 'food' | 'vehicles' | 'feelings' | 'sports';
export type MapWord = { w: string; x: number; y: number; g: Group | null; meanings?: string };

export const GROUPS: { id: Group; name: string }[] = [
  { id: 'animals', name: 'Animals' },
  { id: 'food', name: 'Food' },
  { id: 'vehicles', name: 'Vehicles' },
  { id: 'feelings', name: 'Feelings' },
  { id: 'sports', name: 'Sports' },
];

const W = (w: string, x: number, y: number, g: Group | null, meanings?: string): MapWord => ({ w, x, y, g, meanings });

export const WORDS: MapWord[] = [
  // Animals (top left). Each baby sits the same distance to the left of its grown-up.
  W('puppy', 9, 90, 'animals'), W('dog', 20, 90, 'animals'), W('lion', 32, 90, 'animals'),
  W('kitten', 9, 82, 'animals'), W('cat', 20, 82, 'animals'), W('elephant', 32, 82, 'animals'),
  W('calf', 9, 74, 'animals'), W('cow', 20, 74, 'animals'), W('rabbit', 32, 74, 'animals'),
  W('foal', 9, 66, 'animals'), W('horse', 20, 66, 'animals'), W('mouse', 31, 66, 'animals'),
  // Sports (top right)
  W('baseball', 68, 91, 'sports'), W('tennis', 80, 91, 'sports'), W('golf', 91, 91, 'sports'),
  W('football', 68, 83, 'sports'), W('hockey', 80, 83, 'sports'), W('rugby', 91, 83, 'sports'),
  W('basketball', 68, 75, 'sports'), W('swimming', 82, 75, 'sports'), W('skiing', 93, 75, 'sports'),
  W('running', 68, 67, 'sports'), W('karate', 80, 67, 'sports'),
  // Feelings (middle): happier ones higher up
  W('happy', 40, 60, 'feelings'), W('excited', 50, 60, 'feelings'), W('proud', 60, 60, 'feelings'),
  W('calm', 40, 53, 'feelings'), W('cheerful', 50, 53, 'feelings'), W('hopeful', 63, 53, 'feelings'),
  W('bored', 40, 46, 'feelings'), W('worried', 50, 46, 'feelings'), W('nervous', 63, 46, 'feelings'),
  W('sad', 40, 39, 'feelings'), W('angry', 50, 39, 'feelings'), W('scared', 60, 39, 'feelings'),
  // Food (bottom left)
  W('apple', 9, 34, 'food'), W('bread', 20, 34, 'food'), W('pizza', 32, 34, 'food'),
  W('banana', 9, 26, 'food'), W('cheese', 20, 26, 'food'), W('pasta', 32, 26, 'food'),
  W('grape', 9, 18, 'food'), W('rice', 20, 18, 'food'), W('soup', 32, 18, 'food'),
  W('carrot', 9, 10, 'food'), W('sandwich', 20, 10, 'food'), W('salad', 32, 10, 'food'),
  // Vehicles (bottom right)
  W('truck', 68, 32, 'vehicles'), W('car', 80, 32, 'vehicles'), W('bus', 91, 32, 'vehicles'),
  W('train', 68, 25, 'vehicles'), W('bicycle', 80, 25, 'vehicles'), W('tractor', 92, 25, 'vehicles'),
  W('boat', 68, 17, 'vehicles'), W('helicopter', 80, 17, 'vehicles'), W('scooter', 93, 17, 'vehicles'),
  W('plane', 68, 9, 'vehicles'), W('motorbike', 80, 9, 'vehicles'), W('taxi', 92, 9, 'vehicles'),
  // Two meanings, so they sit between groups
  W('bat', 50, 88, null, 'a flying animal, and the stick you hit a ball with'),
  W('chicken', 12, 50, null, 'a farm animal, and a food'),
  W('rocket', 50, 12, null, 'a space vehicle, and a peppery salad leaf'),
];

/** Baby → grown-up pairs. On this map every pair has the same offset. */
export const PAIRS: [string, string][] = [
  ['puppy', 'dog'],
  ['kitten', 'cat'],
  ['calf', 'cow'],
  ['foal', 'horse'],
];

export const word = (w: string) => WORDS.find((x) => x.w === w);

export const distance = (a: MapWord, b: MapWord) => Math.hypot(a.x - b.x, a.y - b.y);

/** The k closest other words, nearest first. */
export function nearest(of: MapWord, k = 5): { word: MapWord; d: number }[] {
  return WORDS.filter((x) => x.w !== of.w)
    .map((x) => ({ word: x, d: distance(of, x) }))
    .sort((a, b) => a.d - b.d || a.word.w.localeCompare(b.word.w))
    .slice(0, k);
}

/** Groups among a word's nearest neighbours, most common first. */
export function neighbourGroups(of: MapWord, k = 5): Group[] {
  const counts = new Map<Group, number>();
  for (const { word: n } of nearest(of, k)) if (n.g) counts.set(n.g, (counts.get(n.g) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
}

/** A word "between groups": its neighbours come from two or more groups, and it belongs to none. */
export const isBridge = (of: MapWord) => of.g === null && neighbourGroups(of, 4).length >= 2;
