// "The Feedback Loop Simulator" (Lab 15): a toy model of recursive self-improvement,
// not a prediction. Each generation of AI helps build the next one.
//
//   gain_g = r · C · (1 − C / cap) · (reviewed ? 1 − reviewCost : 1)
//   C_{g+1} = C_g + gain_g
//
// - r, the improvement per generation, is multiplied by today's capability C: a more
//   capable AI makes bigger improvements, so gains compound (the feedback loop).
// - The cap is a bottleneck such as computer time: as C nears it, experiments wait and
//   each generation gains less (a logistic curve). No cap means pure compounding.
// - Some generations contain a flawed improvement (fixed by a seed). A human review of
//   that generation catches the flaw, but trims that generation's gain. A flaw nobody
//   reviews is copied into every later generation.
//
// The "no feedback" reference uses the same cap and reviews, but its gain is r · 1
// every generation (today's AI helps, but never gets better at helping).

import { rng } from './random';

export type LoopSettings = {
  /** Improvement per generation as a fraction, e.g. 0.2 for 20%. */
  gain: number;
  /** Bottleneck, as a multiple of today's capability. `null`: no cap. */
  cap: number | null;
  /** Share of generations a person reviews: 0, 0.25, 0.5, 0.75 or 1. */
  review: number;
};

export type LoopOptions = {
  generations: number;
  /** Fraction of a reviewed generation's gain that the review costs (0.25 = a quarter). */
  reviewCost: number;
  /** flaws[g] is true when generation g contains a flawed improvement (index 0 unused). */
  flaws: boolean[];
};

export type Generation = {
  /** 0 is today's AI; 1…n are the generations it helps build. */
  g: number;
  /** Capability as a multiple of today's (1 = today). */
  capability: number;
  /** Capability on the "no feedback" reference line. */
  linear: number;
  reviewed: boolean;
  flawed: boolean;
  caught: boolean;
  /** Unreviewed flaws carried by this generation (copied forward). */
  carried: number;
};

export const CAPS: (number | null)[] = [3, 5, 10, 20, 50, 100, null];
export const REVIEWS = [0, 0.25, 0.5, 0.75, 1];
export const GAINS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4];

/**
 * Is generation g reviewed? Reviews are spread evenly: with 0.5 every second generation,
 * with 0.25 every fourth, with 1 every one.
 */
export function isReviewed(g: number, share: number): boolean {
  if (share <= 0) return false;
  if (share >= 1) return true;
  return Math.floor(g * share + 1e-9) > Math.floor((g - 1) * share + 1e-9);
}

/** Which generations (1…n) contain a flawed improvement. Seeded, so it's the same every time. */
export function makeFlaws(generations: number, rate: number, seed: number): boolean[] {
  const rand = rng(seed * 7919 + 17);
  return Array.from({ length: generations + 1 }, (_, g) => g > 0 && rand() < rate);
}

export function simulate(s: LoopSettings, o: LoopOptions): Generation[] {
  const out: Generation[] = [{ g: 0, capability: 1, linear: 1, reviewed: false, flawed: false, caught: false, carried: 0 }];
  let c = 1;
  let lin = 1;
  let carried = 0;
  for (let g = 1; g <= o.generations; g++) {
    const reviewed = isReviewed(g, s.review);
    const flawed = !!o.flaws[g];
    const slow = reviewed ? 1 - o.reviewCost : 1;
    const room = (x: number) => (s.cap === null ? 1 : Math.max(0, 1 - x / s.cap));
    c += s.gain * c * room(c) * slow;
    lin += s.gain * room(lin) * slow;
    const caught = flawed && reviewed;
    if (flawed && !reviewed) carried += 1;
    out.push({ g, capability: c, linear: lin, reviewed, flawed, caught, carried });
  }
  return out;
}

export function summarise(gens: Generation[]) {
  const last = gens.at(-1)!;
  return {
    final: last.capability,
    linear: last.linear,
    flaws: gens.filter((x) => x.flawed).length,
    caught: gens.filter((x) => x.caught).length,
    missed: last.carried,
    reviews: gens.filter((x) => x.reviewed).length,
  };
}

/** A short label for a review share: "Off", "1 in 4 generations", … */
export function reviewLabel(share: number): string {
  if (share <= 0) return 'Off';
  if (share >= 1) return 'Every generation';
  if (share === 0.5) return '1 in 2 generations';
  if (share === 0.25) return '1 in 4 generations';
  if (share === 0.75) return '3 in 4 generations';
  return `${Math.round(share * 100)}% of generations`;
}
