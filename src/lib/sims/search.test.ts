import { describe, expect, it } from 'vitest';
import { DEFAULT_GRID, DEFAULT_MAZE, heuristic, neighbours, parseMaze, pathLength, runToEnd, startSearch, stepSearch, toggleWall, type Grid } from './search';

const run = (g: Grid, algo: 'bfs' | 'dfs' | 'astar') => runToEnd(g, startSearch(g, algo));

/** True if consecutive cells on the path are open grid neighbours. */
const valid = (g: Grid, path: number[]) =>
  path[0] === g.start && path.at(-1) === g.goal && path.every((c, i) => i === 0 || neighbours(g, path[i - 1]).includes(c));

describe('maze search (Pathfinder)', () => {
  it('parses the built-in maze', () => {
    expect(DEFAULT_MAZE.every((r) => r.length === 21)).toBe(true);
    expect(DEFAULT_GRID.cols).toBe(21);
    expect(DEFAULT_GRID.rows).toBe(13);
    expect(DEFAULT_GRID.start).toBe(0);
    expect(DEFAULT_GRID.goal).toBe(21 * 13 - 1);
  });

  it('every algorithm finds a valid path through the built-in maze', () => {
    for (const a of ['bfs', 'dfs', 'astar'] as const) {
      const s = run(DEFAULT_GRID, a);
      expect(s.status, a).toBe('found');
      expect(valid(DEFAULT_GRID, s.path), a).toBe(true);
    }
  });

  it('BFS finds the shortest path; DFS finds a longer one; A* finds the shortest while exploring less', () => {
    const bfs = run(DEFAULT_GRID, 'bfs');
    const dfs = run(DEFAULT_GRID, 'dfs');
    const astar = run(DEFAULT_GRID, 'astar');
    expect(pathLength(bfs)).toBe(44);
    expect(pathLength(dfs)).toBeGreaterThan(pathLength(bfs) * 1.4);
    expect(pathLength(astar)).toBe(pathLength(bfs));
    expect(astar.explored.size).toBeLessThan(bfs.explored.size * 0.75);
  });

  it('BFS spreads in rings: cells are explored in order of distance from the start', () => {
    const g = DEFAULT_GRID;
    const s = startSearch(g, 'bfs');
    let last = 0;
    for (let i = 0; i < 60; i++) {
      stepSearch(g, s);
      const d = s.g[s.current];
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
  });

  it('reports "no path" when the goal is walled off, after exploring everything reachable', () => {
    let g = parseMaze(['S.#..', '..#..', '..#.G']);
    const s = run(g, 'bfs');
    expect(s.status).toBe('nopath');
    expect(s.explored.size).toBe(6);
    g = toggleWall(g, 7);
    expect(run(g, 'dfs').status).toBe('found');
  });

  it('never puts a wall on the start or goal', () => {
    expect(toggleWall(DEFAULT_GRID, DEFAULT_GRID.start)).toBe(DEFAULT_GRID);
    expect(toggleWall(DEFAULT_GRID, DEFAULT_GRID.goal)).toBe(DEFAULT_GRID);
  });

  it('the A* guess never overestimates the real distance', () => {
    const bfsFromGoal = run({ ...DEFAULT_GRID, start: DEFAULT_GRID.goal, goal: -1 }, 'bfs');
    for (let i = 0; i < DEFAULT_GRID.walls.length; i++) {
      if (DEFAULT_GRID.walls[i] || !bfsFromGoal.explored.has(i)) continue;
      expect(heuristic(DEFAULT_GRID, i)).toBeLessThanOrEqual(bfsFromGoal.g[i]);
    }
  });
});
