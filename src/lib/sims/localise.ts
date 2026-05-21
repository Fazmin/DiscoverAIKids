/**
 * Lost Robot (Lab 11): grid localisation, the way a robot works out where it is on a
 * map it already has. The robot keeps a "belief": a probability for every open square.
 *
 *   sense  the robot checks the four squares around it for walls. Each check is right
 *          with probability `reliability`. Squares whose walls match the reading get
 *          more likely; squares that don't match get less likely (never zero, because
 *          the reading might be the wrong one).
 *   move   the robot drives one square. Every square's probability moves with it
 *          (squares where that move hits a wall keep theirs, as the robot would stay put).
 *
 * This is a histogram (Bayes) filter, the simplest member of the family that real
 * robots and self-driving cars use. Pure and deterministic; noise comes from a seed.
 */

import { rng } from './random';

export type Dir = 'up' | 'right' | 'down' | 'left';
export const DIRS: Dir[] = ['up', 'right', 'down', 'left'];
const STEP: Record<Dir, [number, number]> = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

export type Cell = { x: number; y: number };
export type World = { width: number; height: number; open: boolean[][] };
/** `true` means "wall" in that direction. */
export type Reading = Record<Dir, boolean>;
/** belief[y][x]; walls are always 0. */
export type Belief = number[][];

/** '#' is a wall or shelf, anything else is open floor. Short rows are padded with walls. */
export function parseMap(rows: string[]): World {
  const width = Math.max(...rows.map((r) => r.length));
  const open = rows.map((r) => Array.from(r.padEnd(width, '#'), (c) => c !== '#'));
  return { width, height: rows.length, open };
}

export const isOpen = (w: World, x: number, y: number) => x >= 0 && y >= 0 && x < w.width && y < w.height && w.open[y][x];

export function openCells(w: World): Cell[] {
  const out: Cell[] = [];
  for (let y = 0; y < w.height; y++) for (let x = 0; x < w.width; x++) if (w.open[y][x]) out.push({ x, y });
  return out;
}

/** Where a move really takes you: one square, unless a wall is in the way. */
export function moveFrom(w: World, p: Cell, d: Dir): Cell {
  const [dx, dy] = STEP[d];
  return isOpen(w, p.x + dx, p.y + dy) ? { x: p.x + dx, y: p.y + dy } : p;
}

/** What a perfect sensor would read at p. */
export function truth(w: World, p: Cell): Reading {
  const r = {} as Reading;
  for (const d of DIRS) r[d] = !isOpen(w, p.x + STEP[d][0], p.y + STEP[d][1]);
  return r;
}

/** A real, noisy reading: each direction is flipped with probability 1 − reliability. */
export function read(w: World, p: Cell, reliability: number, rand: () => number): { reading: Reading; wrong: Dir[] } {
  const t = truth(w, p);
  const reading = {} as Reading;
  const wrong: Dir[] = [];
  for (const d of DIRS) {
    const flip = rand() > reliability;
    reading[d] = flip ? !t[d] : t[d];
    if (flip) wrong.push(d);
  }
  return { reading, wrong };
}

export function likelihood(w: World, p: Cell, reading: Reading, reliability: number): number {
  const t = truth(w, p);
  let l = 1;
  for (const d of DIRS) l *= t[d] === reading[d] ? reliability : 1 - reliability;
  return l;
}

function normalise(b: Belief): Belief {
  let total = 0;
  for (const row of b) for (const v of row) total += v;
  return total > 0 ? b.map((row) => row.map((v) => v / total)) : b;
}

/** Before any reading: every open square is equally likely. */
export function uniform(w: World): Belief {
  return normalise(w.open.map((row) => row.map((o) => (o ? 1 : 0))));
}

/** Bayes' rule: belief × how well each square explains the reading, then rescale to 100%. */
export function sense(b: Belief, w: World, reading: Reading, reliability: number): Belief {
  return normalise(b.map((row, y) => row.map((v, x) => (w.open[y][x] ? v * likelihood(w, { x, y }, reading, reliability) : 0))));
}

/** Shift every square's probability by the move. */
export function move(b: Belief, w: World, d: Dir): Belief {
  const out: Belief = b.map((row) => row.map(() => 0));
  for (let y = 0; y < w.height; y++)
    for (let x = 0; x < w.width; x++) {
      if (!b[y][x]) continue;
      const to = moveFrom(w, { x, y }, d);
      out[to.y][to.x] += b[y][x];
    }
  return out;
}

export function top(b: Belief): { cell: Cell; p: number } {
  let best = { cell: { x: 0, y: 0 }, p: -1 };
  b.forEach((row, y) => row.forEach((v, x) => v > best.p && (best = { cell: { x, y }, p: v })));
  return best;
}

/** How many squares are still at least `min` likely. */
export const plausible = (b: Belief, min = 0.01) => b.flat().filter((v) => v >= min).length;

export function entropy(b: Belief): number {
  let h = 0;
  for (const v of b.flat()) if (v > 0) h -= v * Math.log2(v);
  return h;
}

const key = (r: Reading) => DIRS.map((d) => (r[d] ? '1' : '0')).join('');

/**
 * The move that should teach the robot the most: the one whose next reading is
 * expected to leave the least uncertainty (expected entropy, assuming a clean reading).
 */
export function bestMove(b: Belief, w: World): Dir {
  let best: Dir = 'up';
  let bestH = Infinity;
  const now = entropy(b);
  for (const d of DIRS) {
    const moved = move(b, w, d);
    const groups = new Map<string, { mass: number; cells: { v: number }[] }>();
    moved.forEach((row, y) =>
      row.forEach((v, x) => {
        if (!v) return;
        const k = key(truth(w, { x, y }));
        const g = groups.get(k) ?? { mass: 0, cells: [] };
        g.mass += v;
        g.cells.push({ v });
        groups.set(k, g);
      }),
    );
    let h = 0;
    for (const g of groups.values()) {
      let hg = 0;
      for (const c of g.cells) {
        const p = c.v / g.mass;
        if (p > 0) hg -= p * Math.log2(p);
      }
      h += g.mass * hg;
    }
    // A move that changes nothing (walls all round) is never "best" unless nothing helps.
    const stuck = moved.every((row, y) => row.every((v, x) => Math.abs(v - b[y][x]) < 1e-12));
    if (stuck) h = now + 1;
    if (h < bestH - 1e-9) {
      bestH = h;
      best = d;
    }
  }
  return best;
}

/**
 * Can every open square be told apart from every other by moving and sensing (with a
 * perfect sensor)? If not, some places look identical forever and the activity could
 * not be finished. Partition refinement over (reading, where each move leads).
 */
export function distinguishable(w: World): boolean {
  const cells = openCells(w);
  const id = (c: Cell) => c.y * w.width + c.x;
  let cls = new Map(cells.map((c) => [id(c), key(truth(w, c))]));
  for (let round = 0; round < cells.length; round++) {
    const next = new Map(cells.map((c) => [id(c), [cls.get(id(c)), ...DIRS.map((d) => cls.get(id(moveFrom(w, c, d))))].join('|')]));
    const before = new Set(cls.values()).size;
    // Re-label to keep keys short.
    const names = new Map<string, string>();
    for (const v of next.values()) if (!names.has(v)) names.set(v, String(names.size));
    cls = new Map([...next].map(([k, v]) => [k, names.get(v)!]));
    if (new Set(cls.values()).size === before) break;
  }
  return new Set(cls.values()).size === cells.length;
}

export type Localiser = {
  world: World;
  pos: Cell;
  belief: Belief;
  reliability: number;
  readings: number;
  moves: number;
  noisy: number;
  last: { reading: Reading; wrong: Dir[] } | null;
};

export function startLocaliser(w: World, start: Cell, reliability: number): Localiser {
  return { world: w, pos: start, belief: uniform(w), reliability, readings: 0, moves: 0, noisy: 0, last: null };
}

/** Takes a reading with seeded noise (the n-th reading of a round always gets the same noise). */
export function doSense(s: Localiser, seed: number): Localiser {
  const rand = rng(seed * 1009 + s.readings * 31 + 7);
  const r = read(s.world, s.pos, s.reliability, rand);
  return { ...s, belief: sense(s.belief, s.world, r.reading, s.reliability), readings: s.readings + 1, noisy: s.noisy + (r.wrong.length ? 1 : 0), last: r };
}

export function doMove(s: Localiser, d: Dir): Localiser {
  return { ...s, pos: moveFrom(s.world, s.pos, d), belief: move(s.belief, s.world, d), moves: s.moves + 1, last: null };
}

/** Found: the robot's best guess is right and at least `sure` likely. */
export function located(s: Localiser, sure = 0.9): boolean {
  const t = top(s.belief);
  return t.p >= sure && t.cell.x === s.pos.x && t.cell.y === s.pos.y;
}
