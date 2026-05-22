import { describe, expect, it } from 'vitest';
import { mistakesFor, runLoop, summary } from './upgrade';

const all = (count: number) => Array.from({ length: count + 1 }, (_, n) => n >= 2);

describe('upgrade loop (a pretend toy)', () => {
  it('each robot is one level better than the one that helped build it', () => {
    const robots = runLoop(6, [], []);
    expect(robots.map((r) => r.level)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(robots.every((r) => r.bugs === 0)).toBe(true);
  });

  it('without checks a mistake sneaks in and is copied into every later robot', () => {
    const mistakes = [false, false, false, true, false, false, false];
    const robots = runLoop(6, mistakes, []);
    expect(robots.map((r) => r.bugs)).toEqual([0, 0, 1, 1, 1, 1]);
    expect(summary(robots)).toMatchObject({ caught: 0, snuckIn: 1, finalBugs: 1 });
  });

  it('a human check on that build catches the mistake', () => {
    const mistakes = [false, false, false, true, false, true, false];
    const checks = [false, false, false, true, false, false, false];
    const robots = runLoop(6, mistakes, checks);
    expect(robots.map((r) => r.bugs)).toEqual([0, 0, 0, 0, 1, 1]);
    expect(summary(robots)).toMatchObject({ caught: 1, snuckIn: 1, checks: 1 });
    expect(summary(runLoop(6, mistakes, all(6)))).toMatchObject({ caught: 2, snuckIn: 0, finalBugs: 0, checks: 5 });
  });

  it('checks never slow the robots down in this toy', () => {
    expect(runLoop(6, all(6), all(6)).at(-1)!.level).toBe(6);
  });

  it('puts the given number of mistakes on robots 2…n, seeded per run', () => {
    for (let run = 0; run < 5; run++) {
      const m = mistakesFor(run, 6, 2, 12);
      expect(m).toHaveLength(7);
      expect(m[0] || m[1]).toBe(false);
      expect(m.filter(Boolean)).toHaveLength(2);
      expect(mistakesFor(run, 6, 2, 12)).toEqual(m);
    }
    const runs = new Set([0, 1, 2, 3, 4].map((r) => mistakesFor(r, 6, 2, 12).join()));
    expect(runs.size).toBeGreaterThan(1);
  });
});
