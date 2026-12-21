// "The Upgrade Loop" (World 12): a pretend toy, not a prediction. Each robot helps
// build the next, slightly better one. Sometimes a small mistake creeps in while
// building. A "human check" on that build catches it; without one, the mistake is
// copied into the new robot and into every robot it helps build after that.

import { rng } from './random';

export type Robot = {
  /** 1 for the first robot. */
  n: number;
  /** How skilled it is: one level better than the robot that helped build it. */
  level: number;
  /** Mistakes it carries (copied from the robot before, plus any new one that slipped in). */
  bugs: number;
  /** A new mistake appeared while building this robot… */
  mistake: boolean;
  /** …and a human check caught it. */
  caught: boolean;
  /** A human check looked at this build. */
  checked: boolean;
};

export const FIRST: Robot = { n: 1, level: 1, bugs: 0, mistake: false, caught: false, checked: false };

/**
 * Which builds (robot 2 … robot `count`) have a sneaky mistake in a given run.
 * Seeded, so each run is the same every time, but different runs differ.
 */
export function mistakesFor(run: number, count: number, perRun: number, seed: number): boolean[] {
  const rand = rng(seed * 977 + run * 31 + 1);
  const builds = Array.from({ length: count - 1 }, (_, i) => i + 2);
  for (let i = builds.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [builds[i], builds[j]] = [builds[j], builds[i]];
  }
  const chosen = new Set(builds.slice(0, Math.min(perRun, builds.length)));
  // Index = robot number; robot 1 is never built in the loop.
  return Array.from({ length: count + 1 }, (_, n) => chosen.has(n));
}

/** Builds the next robot. `checked`: a person checks this build before the robot starts work. */
export function buildNext(prev: Robot, mistake: boolean, checked: boolean): Robot {
  const caught = mistake && checked;
  return {
    n: prev.n + 1,
    level: prev.level + 1,
    bugs: prev.bugs + (mistake && !caught ? 1 : 0),
    mistake,
    caught,
    checked,
  };
}

/** Plays a whole run. `checks[n]` is true when there is a human check on the build of robot n. */
export function runLoop(count: number, mistakes: boolean[], checks: boolean[]): Robot[] {
  const robots = [FIRST];
  for (let n = 2; n <= count; n++) robots.push(buildNext(robots[n - 2], !!mistakes[n], !!checks[n]));
  return robots;
}

export function summary(robots: Robot[]) {
  return {
    robots: robots.length,
    caught: robots.filter((r) => r.caught).length,
    snuckIn: robots.filter((r) => r.mistake && !r.caught).length,
    checks: robots.filter((r) => r.checked).length,
    finalBugs: robots.at(-1)?.bugs ?? 0,
  };
}
