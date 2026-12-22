// Grid search for Lab 2 (Pathfinder): breadth-first, depth-first and A* on a maze,
// one expansion at a time so students can watch the search spread.
//
// Cells are numbered row by row. "Explored" cells have been taken off the frontier and
// expanded; "frontier" cells have been found but not yet explored. Every algorithm
// stops when it explores the goal, so the explored counts compare fairly.

export type Algo = 'bfs' | 'dfs' | 'astar';
export type Grid = { cols: number; rows: number; walls: boolean[]; start: number; goal: number };
export type Status = 'ready' | 'running' | 'found' | 'nopath';

export type Search = {
  algo: Algo;
  status: Status;
  /** Order matters: a queue (BFS), a stack (DFS) or an open list (A*). */
  frontier: number[];
  explored: Set<number>;
  /** For BFS and A*: cells ever added to the frontier. */
  seen: Set<number>;
  parent: Int32Array;
  g: Float64Array;
  /** The cell explored most recently. */
  current: number;
  path: number[];
  steps: number;
};

export const ALGOS: { id: Algo; name: string; short: string }[] = [
  { id: 'bfs', name: 'Breadth-first', short: 'BFS' },
  { id: 'dfs', name: 'Depth-first', short: 'DFS' },
  { id: 'astar', name: 'A* (with a guess)', short: 'A*' },
];

/** `#` wall, `.` open, `S` start, `G` goal. */
export function parseMaze(lines: string[]): Grid {
  const rows = lines.length;
  const cols = Math.max(...lines.map((l) => l.length));
  const walls: boolean[] = [];
  let start = 0;
  let goal = cols * rows - 1;
  lines.forEach((line, r) => {
    for (let c = 0; c < cols; c++) {
      const ch = line[c] ?? '.';
      walls.push(ch === '#');
      if (ch === 'S') start = r * cols + c;
      if (ch === 'G') goal = r * cols + c;
    }
  });
  return { cols, rows, walls, start, goal };
}

/** The built-in maze: open rooms with several routes, so the algorithms really differ. */
export const DEFAULT_MAZE = [
  'S....#...............',
  '.##..#..#######..##..',
  '.#...#........#...#..',
  '.#.#####..##..#.#.#..',
  '.#.....#...#..#.#....',
  '.#####.#.#.#..#.###..',
  '.......#.#.#....#....',
  '.#######.#.######.#..',
  '.........#........#..',
  '.###.#####.######.#..',
  '...#.....#......#.#..',
  '.#.#####.######.#.#..',
  '.#...............#..G',
];

export const DEFAULT_GRID = parseMaze(DEFAULT_MAZE);

export const rc = (g: Grid, i: number) => ({ r: Math.floor(i / g.cols), c: i % g.cols });

/** Open neighbours in a fixed order: up, right, down, left. */
export function neighbours(g: Grid, i: number): number[] {
  const { r, c } = rc(g, i);
  const out: number[] = [];
  if (r > 0) out.push(i - g.cols);
  if (c < g.cols - 1) out.push(i + 1);
  if (r < g.rows - 1) out.push(i + g.cols);
  if (c > 0) out.push(i - 1);
  return out.filter((n) => !g.walls[n]);
}

/** Manhattan distance to the goal: A*'s "guess" of how far is left. */
export function heuristic(g: Grid, i: number): number {
  const a = rc(g, i);
  const b = rc(g, g.goal);
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

export function startSearch(g: Grid, algo: Algo): Search {
  const n = g.cols * g.rows;
  const s: Search = {
    algo,
    status: 'ready',
    frontier: [g.start],
    explored: new Set(),
    seen: new Set([g.start]),
    parent: new Int32Array(n).fill(-1),
    g: new Float64Array(n).fill(Infinity),
    current: -1,
    path: [],
    steps: 0,
  };
  s.g[g.start] = 0;
  if (g.walls[g.start] || g.walls[g.goal]) s.status = 'nopath';
  return s;
}

function pickAStar(g: Grid, s: Search): number {
  let best = 0;
  for (let k = 1; k < s.frontier.length; k++) {
    const a = s.frontier[k];
    const b = s.frontier[best];
    const fa = s.g[a] + heuristic(g, a);
    const fb = s.g[b] + heuristic(g, b);
    // Ties go to the cell that has come further (closer to the goal), then to the older one.
    if (fa < fb || (fa === fb && s.g[a] > s.g[b])) best = k;
  }
  return best;
}

/** Explores one cell. Mutates and returns the search. */
export function stepSearch(g: Grid, s: Search): Search {
  if (s.status === 'found' || s.status === 'nopath') return s;
  s.status = 'running';
  let cell = -1;
  while (s.frontier.length) {
    let c: number;
    if (s.algo === 'bfs') c = s.frontier.shift()!;
    else if (s.algo === 'dfs') c = s.frontier.pop()!;
    else c = s.frontier.splice(pickAStar(g, s), 1)[0];
    if (!s.explored.has(c)) {
      cell = c;
      break;
    }
  }
  if (cell < 0) {
    s.status = 'nopath';
    return s;
  }
  s.explored.add(cell);
  s.current = cell;
  s.steps += 1;
  if (cell === g.goal) {
    s.status = 'found';
    s.path = pathTo(s, cell);
    s.frontier = s.frontier.filter((f) => !s.explored.has(f));
    return s;
  }
  const next = neighbours(g, cell).filter((nb) => !s.explored.has(nb));
  if (s.algo === 'dfs') {
    // Push in reverse so the first neighbour (up) is explored first. A cell may sit on the
    // stack more than once; its parent is whoever pushed it last, as in a recursive DFS.
    for (const nb of [...next].reverse()) {
      s.frontier = s.frontier.filter((f) => f !== nb);
      s.frontier.push(nb);
      s.parent[nb] = cell;
    }
  } else {
    for (const nb of next) {
      const cost = s.g[cell] + 1;
      if (cost < s.g[nb]) {
        s.g[nb] = cost;
        s.parent[nb] = cell;
        if (!s.seen.has(nb)) {
          s.seen.add(nb);
          s.frontier.push(nb);
        }
      }
    }
  }
  if (!s.frontier.length) s.status = 'nopath';
  return s;
}

export function pathTo(s: Search, cell: number): number[] {
  const out: number[] = [];
  for (let c = cell, guard = 0; c >= 0 && guard < s.parent.length + 1; c = s.parent[c], guard++) out.push(c);
  return out.reverse();
}

export function runToEnd(g: Grid, s: Search, maxSteps = 100000): Search {
  for (let i = 0; i < maxSteps && (s.status === 'ready' || s.status === 'running'); i++) stepSearch(g, s);
  return s;
}

/** Number of moves on the path found (cells minus one), or 0. */
export const pathLength = (s: Search) => Math.max(0, s.path.length - 1);

export function toggleWall(g: Grid, i: number): Grid {
  if (i === g.start || i === g.goal) return g;
  const walls = [...g.walls];
  walls[i] = !walls[i];
  return { ...g, walls };
}
