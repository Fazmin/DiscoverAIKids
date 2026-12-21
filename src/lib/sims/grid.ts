/**
 * Grid worlds for World 2 (Guide Bit: arrow programs through a maze) and World 9
 * (Rover Rescue: sense → think → act rules on a crater field). Pure and deterministic.
 *
 * A grid is a list of equal-length strings (short rows are padded with walls):
 *   #  wall / crater edge     o  rock        .  open floor
 *   G  goal (star or flag)    B  start       > < ^ v  start, facing that way
 */

export type Dir = 'up' | 'right' | 'down' | 'left';
export type Pos = { x: number; y: number };
export type Tile = 'wall' | 'rock' | 'floor' | 'goal';

export type Grid = {
  width: number;
  height: number;
  /** tiles[y][x] */
  tiles: Tile[][];
  start: Pos;
  /** Which way the start faces (from an arrow start; otherwise `right`). */
  face: Dir;
  goal: Pos | null;
};

/** Clockwise, so turning right is +1 and turning left is −1. */
export const DIRS: Dir[] = ['up', 'right', 'down', 'left'];
export const STEP: Record<Dir, Pos> = { up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
const ARROWS: Record<string, Dir> = { '^': 'up', '>': 'right', v: 'down', '<': 'left' };

export function parseGrid(rows: string[]): Grid {
  const width = Math.max(1, ...rows.map((r) => r.length));
  const height = Math.max(1, rows.length);
  let start: Pos | null = null;
  let face: Dir = 'right';
  let goal: Pos | null = null;
  const tiles: Tile[][] = [];
  for (let y = 0; y < height; y++) {
    const row = (rows[y] ?? '').padEnd(width, '#');
    const line: Tile[] = [];
    for (let x = 0; x < width; x++) {
      const c = row[x];
      if (c === '#') line.push('wall');
      else if (c === 'o' || c === 'O') line.push('rock');
      else if (c === 'G') {
        goal ??= { x, y };
        line.push('goal');
      } else {
        if ((c === 'B' || c in ARROWS) && !start) {
          start = { x, y };
          if (c in ARROWS) face = ARROWS[c];
        }
        line.push('floor');
      }
    }
    tiles.push(line);
  }
  if (!start) {
    // Be forgiving about a grid with no start: use the first open square.
    outer: for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (tiles[y][x] === 'floor') {
          start = { x, y };
          break outer;
        }
  }
  return { width, height, tiles, start: start ?? { x: 0, y: 0 }, face, goal };
}

export const tileAt = (g: Grid, p: Pos): Tile => (p.x < 0 || p.y < 0 || p.x >= g.width || p.y >= g.height ? 'wall' : g.tiles[p.y][p.x]);
export const blocked = (g: Grid, p: Pos) => {
  const t = tileAt(g, p);
  return t === 'wall' || t === 'rock';
};
export const add = (p: Pos, d: Dir): Pos => ({ x: p.x + STEP[d].x, y: p.y + STEP[d].y });
export const samePos = (a: Pos | null, b: Pos | null) => !!a && !!b && a.x === b.x && a.y === b.y;
export const turn = (d: Dir, way: 'left' | 'right'): Dir => DIRS[(DIRS.indexOf(d) + (way === 'right' ? 1 : 3)) % 4];

// ---------------------------------------------------------------- arrow programs (Guide Bit)

export type ProgramResult = {
  /** Where Bit is after each block that ran; path[0] is the start. */
  path: Pos[];
  /** goal: reached it · bump: a block walked into a wall · short: ran out of blocks first. */
  status: 'goal' | 'bump' | 'short';
  /** The block that reached the goal or bumped (program.length when short). */
  stoppedAt: number;
};

/** Runs arrow blocks one at a time. Bit stops at the goal (later blocks are not needed) or at a wall. */
export function runProgram(g: Grid, program: Dir[]): ProgramResult {
  let pos = g.start;
  const path: Pos[] = [pos];
  for (let i = 0; i < program.length; i++) {
    const nextPos = add(pos, program[i]);
    if (blocked(g, nextPos)) return { path, status: 'bump', stoppedAt: i };
    pos = nextPos;
    path.push(pos);
    if (samePos(pos, g.goal)) return { path, status: 'goal', stoppedAt: i };
  }
  return { path, status: 'short', stoppedAt: program.length };
}

/** The fewest arrow blocks from the start to the goal (breadth-first search), or null. */
export function shortestProgram(g: Grid): Dir[] | null {
  if (!g.goal) return null;
  const key = (p: Pos) => p.y * g.width + p.x;
  const prev = new Map<number, { from: Pos; d: Dir } | null>([[key(g.start), null]]);
  const queue: Pos[] = [g.start];
  while (queue.length) {
    const p = queue.shift()!;
    if (samePos(p, g.goal)) {
      const moves: Dir[] = [];
      let cur = p;
      for (let link = prev.get(key(cur)); link; link = prev.get(key(cur))) {
        moves.unshift(link.d);
        cur = link.from;
      }
      return moves;
    }
    for (const d of DIRS) {
      const n = add(p, d);
      if (blocked(g, n) || prev.has(key(n))) continue;
      prev.set(key(n), { from: p, d });
      queue.push(n);
    }
  }
  return null;
}

// ---------------------------------------------------------------- sense → think → act (Rover Rescue)

/** What the rover's camera sees in the square straight ahead. Walls and rocks both count as rocks. */
export type Sense = 'clear' | 'rock' | 'flag';
export type Action = 'forward' | 'left' | 'right' | 'stop';
export type Rules = Record<Sense, Action>;

export const SENSES: Sense[] = ['clear', 'rock', 'flag'];
export const ACTIONS: Action[] = ['forward', 'left', 'right', 'stop'];
export const DEFAULT_RULES: Rules = { clear: 'forward', rock: 'forward', flag: 'forward' };

export function senseAhead(g: Grid, pos: Pos, face: Dir): Sense {
  const ahead = add(pos, face);
  if (blocked(g, ahead)) return 'rock';
  return tileAt(g, ahead) === 'goal' ? 'flag' : 'clear';
}

export type Tick = {
  pos: Pos;
  face: Dir;
  sense: Sense;
  action: Action;
  /** Where the rover is and which way it faces after acting. */
  next: { pos: Pos; face: Dir };
  outcome: 'move' | 'turn' | 'stop' | 'bump' | 'goal';
};

export type RoverResult = {
  ticks: Tick[];
  /** goal: drove onto the flag · bump: drove into a rock · stopped: a stop rule fired · loop: going round in circles. */
  status: 'goal' | 'bump' | 'stopped' | 'loop';
};

/**
 * Plays the robot loop: each tick the rover senses the square ahead, looks up the rule
 * for what it sensed, and acts. A turn is a whole tick (the rover then senses again).
 * The rules never change while it runs, so a repeated place and heading means a loop.
 */
export function runRover(g: Grid, rules: Rules, maxTicks = 80): RoverResult {
  let pos = g.start;
  let face = g.face;
  const ticks: Tick[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < maxTicks; i++) {
    const state = `${pos.x},${pos.y},${face}`;
    if (seen.has(state)) return { ticks, status: 'loop' };
    seen.add(state);
    const sense = senseAhead(g, pos, face);
    const action = rules[sense];
    const tick = (outcome: Tick['outcome'], next = { pos, face }): Tick => ({ pos, face, sense, action, next, outcome });
    if (action === 'stop') {
      ticks.push(tick('stop'));
      return { ticks, status: 'stopped' };
    }
    if (action === 'left' || action === 'right') {
      const t = tick('turn', { pos, face: turn(face, action) });
      ticks.push(t);
      face = t.next.face;
      continue;
    }
    if (sense === 'rock') {
      ticks.push(tick('bump'));
      return { ticks, status: 'bump' };
    }
    const t = tick(sense === 'flag' ? 'goal' : 'move', { pos: add(pos, face), face });
    ticks.push(t);
    if (t.outcome === 'goal') return { ticks, status: 'goal' };
    pos = t.next.pos;
  }
  return { ticks, status: 'loop' };
}

/**
 * Every way to fill in the `editable` rules (the others keep `base`) that gets the
 * rover to the flag. Used for Bit's tip, and to check that authored levels can be won.
 */
export function workingRules(g: Grid, base: Rules, editable: Sense[], choices: Partial<Record<Sense, Action[]>> = {}): Rules[] {
  const found: Rules[] = [];
  const walk = (i: number, rules: Rules) => {
    if (i === editable.length) {
      if (runRover(g, rules).status === 'goal') found.push({ ...rules });
      return;
    }
    const s = editable[i];
    for (const a of choices[s] ?? ACTIONS) walk(i + 1, { ...rules, [s]: a });
  };
  walk(0, { ...base });
  return found;
}
