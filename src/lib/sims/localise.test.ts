import { describe, expect, it } from 'vitest';
import {
  bestMove,
  distinguishable,
  doMove,
  doSense,
  located,
  move,
  moveFrom,
  openCells,
  parseMap,
  plausible,
  sense,
  startLocaliser,
  top,
  truth,
  uniform,
  type Reading,
} from './localise';

// The warehouse map used by the LostRobot activity (keep in sync with its default).
const WAREHOUSE = ['###########', '#.....#...#', '#.##.##.#.#', '#....#..#.#', '##.#...##.#', '#..#.#....#', '###########'];

const total = (b: number[][]) => b.flat().reduce((a, v) => a + v, 0);

describe('grid localisation', () => {
  const w = parseMap(WAREHOUSE);

  it('starts with every open square equally likely', () => {
    const b = uniform(w);
    const n = openCells(w).length;
    expect(total(b)).toBeCloseTo(1, 10);
    expect(b[1][1]).toBeCloseTo(1 / n, 10);
    expect(b[0][0]).toBe(0);
  });

  it('reads walls around a square', () => {
    expect(truth(w, { x: 1, y: 1 })).toEqual({ up: true, right: false, down: false, left: true });
  });

  it('a reading makes matching squares likelier and keeps probabilities adding to 1', () => {
    const r = truth(w, { x: 9, y: 3 });
    const b = sense(uniform(w), w, r, 0.95);
    expect(total(b)).toBeCloseTo(1, 10);
    // Seven squares look like a north–south corridor; each should now be ~1/7.
    expect(plausible(b, 0.05)).toBe(7);
    expect(b[3][9]).toBeGreaterThan(0.13);
    expect(b[1][1]).toBeLessThan(0.01);
    expect(b[1][1]).toBeGreaterThan(0); // never certain a reading is right
  });

  it('a perfect sensor rules squares out completely', () => {
    const b = sense(uniform(w), w, truth(w, { x: 5, y: 1 }), 1);
    expect(top(b)).toEqual({ cell: { x: 5, y: 1 }, p: 1 });
  });

  it('moving shifts belief, and squares blocked by a wall keep theirs', () => {
    const b = sense(uniform(w), w, truth(w, { x: 5, y: 1 }), 1);
    const m = move(b, w, 'left');
    expect(m[1][4]).toBeCloseTo(1, 10);
    const stay = move(b, w, 'up');
    expect(stay[1][5]).toBeCloseTo(1, 10);
    expect(moveFrom(w, { x: 5, y: 1 }, 'up')).toEqual({ x: 5, y: 1 });
  });

  it('every square of the warehouse can be told apart eventually', () => {
    expect(distinguishable(w)).toBe(true);
    expect(distinguishable(parseMap(['#####', '#.#.#', '#####']))).toBe(false); // two identical cupboards
  });

  it('suggested moves always find the robot, even with a dusty sensor', () => {
    for (const reliability of [0.95, 0.85])
      for (const start of openCells(w)) {
        let s = doSense(startLocaliser(w, start, reliability), 1);
        let steps = 0;
        while (!located(s) && steps < 30) {
          s = doSense(doMove(s, bestMove(s.belief, w)), 1);
          steps++;
        }
        expect(located(s), `${start.x},${start.y} @ ${reliability}`).toBe(true);
      }
  });

  it('noise is seeded: the same round gives the same readings', () => {
    const a = doSense(startLocaliser(w, { x: 3, y: 1 }, 0.85), 4);
    const b = doSense(startLocaliser(w, { x: 3, y: 1 }, 0.85), 4);
    expect(a.last).toEqual(b.last);
    expect(a.belief).toEqual(b.belief);
  });

  it('a wrong reading lowers, but does not zero, the true square', () => {
    const t = truth(w, { x: 1, y: 1 });
    const wrong: Reading = { ...t, right: !t.right };
    const b = sense(uniform(w), w, wrong, 0.9);
    expect(b[1][1]).toBeGreaterThan(0);
    const after = sense(sense(b, w, t, 0.9), w, t, 0.9);
    expect(after[1][1]).toBeGreaterThan(b[1][1]);
  });
});
