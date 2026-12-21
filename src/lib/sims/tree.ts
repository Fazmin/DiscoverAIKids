// Hand-built decision trees for Lab 2 (TreeBuilder). A tree is a map from a node's
// path ("" is the root, then "y"/"n" for each yes/no answer) to the question asked
// there. Nodes without a question are leaves: like a real decision tree, a leaf
// predicts the most common class among the training cards that reach it.

export type ClassId = 'mammal' | 'bird' | 'fish' | 'reptile';
export type QuestionId = 'feathers' | 'fur' | 'fly' | 'water' | 'eggs' | 'scales' | 'milk' | 'gills';
export type Traits = Record<QuestionId, boolean>;
export type Animal = { id: string; name: string; emoji: string; cls: ClassId; traits: Traits; note?: string };
export type Tree = Record<string, QuestionId>;

export const CLASSES: { id: ClassId; name: string; emoji: string }[] = [
  { id: 'mammal', name: 'Mammal', emoji: '🐾' },
  { id: 'bird', name: 'Bird', emoji: '🪶' },
  { id: 'fish', name: 'Fish', emoji: '🐟' },
  { id: 'reptile', name: 'Reptile', emoji: '🦎' },
];

export const QUESTIONS: { id: QuestionId; text: string; expert: boolean }[] = [
  { id: 'feathers', text: 'Has feathers?', expert: false },
  { id: 'fur', text: 'Covered in fur?', expert: false },
  { id: 'fly', text: 'Can fly?', expert: false },
  { id: 'water', text: 'Lives in water?', expert: false },
  { id: 'eggs', text: 'Lays eggs?', expert: false },
  { id: 'scales', text: 'Covered in scales?', expert: false },
  { id: 'milk', text: 'Feeds its babies milk?', expert: true },
  { id: 'gills', text: 'Breathes with gills?', expert: true },
];

/** Questions can be asked at depths 0, 1 and 2, so a tree has at most 8 leaves. */
export const MAX_QUESTION_DEPTH = 2;

const t = (feathers: 0 | 1, fur: 0 | 1, fly: 0 | 1, water: 0 | 1, eggs: 0 | 1, scales: 0 | 1, milk: 0 | 1, gills: 0 | 1): Traits => ({
  feathers: !!feathers,
  fur: !!fur,
  fly: !!fly,
  water: !!water,
  eggs: !!eggs,
  scales: !!scales,
  milk: !!milk,
  gills: !!gills,
});

//                                                  feathers fur fly water eggs scales milk gills
export const TRAINING: Animal[] = [
  { id: 'dog', name: 'Dog', emoji: '🐕', cls: 'mammal', traits: t(0, 1, 0, 0, 0, 0, 1, 0) },
  { id: 'cow', name: 'Cow', emoji: '🐄', cls: 'mammal', traits: t(0, 1, 0, 0, 0, 0, 1, 0) },
  { id: 'rabbit', name: 'Rabbit', emoji: '🐇', cls: 'mammal', traits: t(0, 1, 0, 0, 0, 0, 1, 0) },
  { id: 'eagle', name: 'Eagle', emoji: '🦅', cls: 'bird', traits: t(1, 0, 1, 0, 1, 0, 0, 0) },
  { id: 'parrot', name: 'Parrot', emoji: '🦜', cls: 'bird', traits: t(1, 0, 1, 0, 1, 0, 0, 0) },
  { id: 'owl', name: 'Owl', emoji: '🦉', cls: 'bird', traits: t(1, 0, 1, 0, 1, 0, 0, 0) },
  { id: 'salmon', name: 'Salmon', emoji: '🐟', cls: 'fish', traits: t(0, 0, 0, 1, 1, 1, 0, 1) },
  { id: 'clownfish', name: 'Clownfish', emoji: '🐠', cls: 'fish', traits: t(0, 0, 0, 1, 1, 1, 0, 1) },
  { id: 'trout', name: 'Trout', emoji: '🐟', cls: 'fish', traits: t(0, 0, 0, 1, 1, 1, 0, 1) },
  { id: 'snake', name: 'Snake', emoji: '🐍', cls: 'reptile', traits: t(0, 0, 0, 0, 1, 1, 0, 0) },
  { id: 'lizard', name: 'Lizard', emoji: '🦎', cls: 'reptile', traits: t(0, 0, 0, 0, 1, 1, 0, 0) },
  { id: 'tortoise', name: 'Tortoise', emoji: '🐢', cls: 'reptile', traits: t(0, 0, 0, 0, 1, 1, 0, 0) },
];

/** Real animals that break the obvious rules. */
export const TRICKY: Animal[] = [
  { id: 'penguin', name: 'Penguin', emoji: '🐧', cls: 'bird', traits: t(1, 0, 0, 1, 1, 0, 0, 0), note: 'A bird that cannot fly and hunts at sea.' },
  { id: 'bat', name: 'Bat', emoji: '🦇', cls: 'mammal', traits: t(0, 1, 1, 0, 0, 0, 1, 0), note: 'A furry mammal that flies.' },
  { id: 'whale', name: 'Whale', emoji: '🐋', cls: 'mammal', traits: t(0, 0, 0, 1, 0, 0, 1, 0), note: 'A mammal that lives in the sea and breathes air. It has almost no hair.' },
  { id: 'platypus', name: 'Platypus', emoji: '🦆', cls: 'mammal', traits: t(0, 1, 0, 1, 1, 0, 1, 0), note: 'A furry mammal with a duck-like bill. It swims and lays eggs.' },
  { id: 'crocodile', name: 'Crocodile', emoji: '🐊', cls: 'reptile', traits: t(0, 0, 0, 1, 1, 1, 0, 0), note: 'A scaly reptile that lives mostly in water but breathes air.' },
];

export const depthOf = (path: string) => path.length;

/** The leaf an animal ends up in. */
export function route(tree: Tree, a: Animal): string {
  let path = '';
  for (let guard = 0; guard < 8; guard++) {
    const q = tree[path];
    if (!q) return path;
    path += a.traits[q] ? 'y' : 'n';
  }
  return path;
}

/** Animals (from `pool`) whose route passes through `path`. */
export function reaching(tree: Tree, path: string, pool: Animal[]): Animal[] {
  return pool.filter((a) => route(tree, a).startsWith(path));
}

export type Leaf = { path: string; cls: ClassId | null; counts: Record<ClassId, number>; pure: boolean };

/** Majority class of the training cards at a leaf (ties go to the earlier class in CLASSES). */
export function leafLabel(tree: Tree, path: string, training: Animal[] = TRAINING): Leaf {
  const counts = { mammal: 0, bird: 0, fish: 0, reptile: 0 } as Record<ClassId, number>;
  for (const a of training) if (route(tree, a) === path) counts[a.cls] += 1;
  let cls: ClassId | null = null;
  for (const c of CLASSES) if (counts[c.id] > 0 && (cls === null || counts[c.id] > counts[cls])) cls = c.id;
  const kinds = CLASSES.filter((c) => counts[c.id] > 0).length;
  return { path, cls, counts, pure: kinds <= 1 };
}

export function predict(tree: Tree, a: Animal, training: Animal[] = TRAINING): ClassId | null {
  return leafLabel(tree, route(tree, a), training).cls;
}

export function score(tree: Tree, animals: Animal[], training: Animal[] = TRAINING): { right: number; total: number } {
  const right = animals.filter((a) => predict(tree, a, training) === a.cls).length;
  return { right, total: animals.length };
}

/** All node paths in the tree: every question node and every leaf below one. */
export function nodes(tree: Tree): string[] {
  const out: string[] = [];
  const walk = (p: string) => {
    out.push(p);
    if (tree[p]) {
      walk(p + 'y');
      walk(p + 'n');
    }
  };
  walk('');
  return out;
}

/** Asks `q` at `path`, replacing whatever was asked there (its branches are cleared). */
export function ask(tree: Tree, path: string, q: QuestionId): Tree {
  if (depthOf(path) > MAX_QUESTION_DEPTH) return tree;
  const next = prune(tree, path);
  next[path] = q;
  return next;
}

/** Turns `path` back into a leaf. */
export function prune(tree: Tree, path: string): Tree {
  const next: Tree = {};
  for (const [p, q] of Object.entries(tree)) if (!p.startsWith(path)) next[p] = q;
  return next;
}

export const questionCount = (tree: Tree) => Object.keys(tree).length;

/** Questions on the way from the root to `path`, with the answer taken at each. */
export function pathQuestions(tree: Tree, path: string): { q: QuestionId; yes: boolean }[] {
  const out: { q: QuestionId; yes: boolean }[] = [];
  for (let i = 0; i < path.length; i++) {
    const q = tree[path.slice(0, i)];
    if (q) out.push({ q, yes: path[i] === 'y' });
  }
  return out;
}
