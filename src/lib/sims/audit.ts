// Bias Audit (Lab 13): a toy model that picks students for a pretend after-school
// robotics club. It is trained on five years of past decisions, and those decisions
// leaned heavily on "had a robotics kit at home", which is far more common in one
// neighbourhood. The model never sees the neighbourhood, but the kit input stands in
// for it (a proxy), so qualified students from the other neighbourhood are missed.
//
// Everything is seeded and small enough to recompute on every slider move. In this
// pretend world we know who is truly "qualified" (did well in the club's first
// project), so the audit can measure who was wrongly missed. Real auditors usually
// have to estimate that.

import { clamp, gauss, rng } from './random';

export const GROUPS = ['Hillside', 'Riverside'] as const;
export type Group = 0 | 1;

/** This year's club places, for 400 applicants (200 from each neighbourhood). */
export const PLACES = 140;
/** The club wants to be (nearly) full: at least this many picked. */
export const MIN_PICKS = 126;
/** How close two rates must be (in percentage points) to count as "equal". */
export const TOLERANCE = 5;

export type Student = {
  group: Group;
  /** Hands-on robotics puzzle score, 0–100. */
  puzzle: number;
  /** Teacher rating, 1–5. */
  teacher: number;
  /** Had a robotics kit at home. */
  kit: 0 | 1;
  /** Pretend ground truth: did well in the club's first project. */
  qualified: boolean;
  /** What the old, kit-loving selection method decided. */
  pastPick: boolean;
};

export type Data = { train: Student[]; test: Student[] };

/** How often each neighbourhood had a kit at home. */
export const KIT_RATE: Record<Group, number> = { 0: 0.7, 1: 0.15 };

function student(rand: () => number, group: Group): Student {
  const kit: 0 | 1 = rand() < KIT_RATE[group] ? 1 : 0;
  // Same spread of talent in both neighbourhoods. A kit at home gives real practice,
  // so kit owners are a little more ready right now: unequal opportunity, not ability.
  const skill = gauss(rand) + 0.4 * kit;
  const qualified = skill + gauss(rand, 0, 0.3) > 0.55;
  const puzzle = clamp(Math.round(55 + 14 * skill + gauss(rand, 0, 5)), 0, 100);
  const teacher = clamp(Math.round(3 + 0.7 * skill + gauss(rand, 0, 0.6)), 1, 5);
  // The old selectors mostly picked students they already knew from Hillside, where the
  // club used to meet, plus anyone who had robotics experience at home.
  const pastPick = 0.6 * ((puzzle - 55) / 14) + 0.25 * (teacher - 3) + 1.4 * (group === 0 ? 1 : 0) + 0.3 * kit + gauss(rand, 0, 0.5) > 1.4;
  return { group, puzzle, teacher, kit, qualified, pastPick };
}

/**
 * Five years of past applicants (75% Hillside: few Riverside students applied) for
 * training, and this year's 400 applicants (200 from each) for the audit.
 */
export function makeData(seed = 7): Data {
  const rand = rng(seed);
  const train: Student[] = [];
  for (let i = 0; i < 600; i++) train.push(student(rand, i % 4 === 3 ? 1 : 0));
  const test: Student[] = [];
  for (let i = 0; i < 400; i++) test.push(student(rand, (i % 2) as Group));
  return { train, test };
}

// ---------------------------------------------------------------- the model

export type Fix = {
  /** Reweigh the training data so both neighbourhoods count equally, with the same share of past picks. */
  rebalance: boolean;
  /** Leave the "robotics kit at home" input out. */
  dropKit: boolean;
};

export const FEATURES = ['puzzle', 'teacher', 'kit'] as const;
export type Feature = (typeof FEATURES)[number];

export type Model = { weights: Record<Feature, number>; bias: number };

const inputs = (s: Student): Record<Feature, number> => ({ puzzle: (s.puzzle - 55) / 14, teacher: s.teacher - 3, kit: s.kit });
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/**
 * Sample weights that make neighbourhood and past outcome independent ("reweighing"):
 * w(g, y) = P(g)·P(y) / P(g, y). Without rebalancing every example counts once.
 */
export function sampleWeights(data: Student[], rebalance: boolean): number[] {
  if (!rebalance) return data.map(() => 1);
  const n = data.length;
  const count = (f: (s: Student) => boolean) => data.filter(f).length;
  return data.map((s) => {
    const pg = count((x) => x.group === s.group) / n;
    const py = count((x) => x.pastPick === s.pastPick) / n;
    const pgy = count((x) => x.group === s.group && x.pastPick === s.pastPick) / n;
    return (pg * py) / pgy;
  });
}

/** Logistic regression trained by gradient descent to copy past picks. Deterministic. */
export function train(data: Student[], fix: Fix): Model {
  const used = FEATURES.filter((f) => !(fix.dropKit && f === 'kit'));
  const sw = sampleWeights(data, fix.rebalance);
  const total = sw.reduce((a, b) => a + b, 0);
  const x = data.map(inputs);
  const w: Record<Feature, number> = { puzzle: 0, teacher: 0, kit: 0 };
  let b = 0;
  for (let it = 0; it < 700; it++) {
    const g: Record<Feature, number> = { puzzle: 0, teacher: 0, kit: 0 };
    let gb = 0;
    for (let i = 0; i < data.length; i++) {
      let z = b;
      for (const f of used) z += w[f] * x[i][f];
      const err = (sigmoid(z) - (data[i].pastPick ? 1 : 0)) * sw[i];
      for (const f of used) g[f] += err * x[i][f];
      gb += err;
    }
    for (const f of used) w[f] -= 0.8 * (g[f] / total + 0.002 * w[f]);
    b -= 0.8 * (gb / total);
  }
  return { weights: w, bias: b };
}

/** The model's score for a student, 0–100. */
export function score(m: Model, s: Student): number {
  const x = inputs(s);
  let z = m.bias;
  for (const f of FEATURES) z += m.weights[f] * x[f];
  return Math.round(sigmoid(z) * 100);
}

// ---------------------------------------------------------------- the audit

export type GroupResult = {
  n: number;
  picked: number;
  qualified: number;
  /** Qualified students who were not picked (false negatives). */
  missed: number;
  /** Picked students who were not qualified (false positives). */
  wrongPicks: number;
  /** Share of the group picked, 0–1. */
  pickRate: number;
  /** Share of the group's qualified students who were missed, 0–1. */
  missRate: number;
};

export type Audit = {
  groups: [GroupResult, GroupResult];
  picked: number;
  /** Share of all decisions that match who was truly qualified. */
  rightAboutQualified: number;
  /** Share of decisions that match what the old method would have done. */
  matchesPast: number;
};

/** Gaps in percentage points, rounded. */
export const pickGap = (a: Audit) => Math.round(Math.abs(a.groups[0].pickRate - a.groups[1].pickRate) * 100);
export const missGap = (a: Audit) => Math.round(Math.abs(a.groups[0].missRate - a.groups[1].missRate) * 100);

/** Picks everyone whose score is at least their neighbourhood's threshold. */
export function audit(students: Student[], scores: number[], thresholds: [number, number]): Audit {
  const groups = [0, 1].map((g) => {
    let n = 0;
    let picked = 0;
    let qualified = 0;
    let missed = 0;
    let wrongPicks = 0;
    students.forEach((s, i) => {
      if (s.group !== g) return;
      const pick = scores[i] >= thresholds[g];
      n++;
      if (pick) picked++;
      if (s.qualified) qualified++;
      if (s.qualified && !pick) missed++;
      if (!s.qualified && pick) wrongPicks++;
    });
    return { n, picked, qualified, missed, wrongPicks, pickRate: n ? picked / n : 0, missRate: qualified ? missed / qualified : 0 };
  }) as [GroupResult, GroupResult];
  let right = 0;
  let past = 0;
  students.forEach((s, i) => {
    const pick = scores[i] >= thresholds[s.group];
    if (pick === s.qualified) right++;
    if (pick === s.pastPick) past++;
  });
  return {
    groups,
    picked: groups[0].picked + groups[1].picked,
    rightAboutQualified: right / students.length,
    matchesPast: past / students.length,
  };
}

/** The lowest single threshold that fits everyone picked into the club's places. */
export function fillPlaces(scores: number[], places = PLACES): number {
  for (let t = 0; t <= 101; t++) if (scores.filter((s) => s >= t).length <= places) return t;
  return 101;
}

export type Checks = {
  /** Demographic parity: both neighbourhoods picked at (about) the same rate. */
  equalPicks: boolean;
  /** Equal opportunity: qualified students missed at (about) the same rate. */
  equalMisses: boolean;
  /** Equal treatment: one threshold for everyone. */
  sameRule: boolean;
  /** Not a fairness definition but a real limit: the club is (nearly) full, and not over. */
  fits: boolean;
};

export function checks(a: Audit, thresholds: [number, number]): Checks {
  return {
    equalPicks: pickGap(a) <= TOLERANCE,
    equalMisses: missGap(a) <= TOLERANCE,
    sameRule: thresholds[0] === thresholds[1],
    fits: a.picked <= PLACES && a.picked >= MIN_PICKS,
  };
}

export const checksMet = (c: Checks) => [c.equalPicks, c.equalMisses, c.sameRule, c.fits].filter(Boolean).length;

/** Share of each neighbourhood with a kit at home, in a set of students. */
export function kitShare(students: Student[]): [number, number] {
  return [0, 1].map((g) => {
    const xs = students.filter((s) => s.group === g);
    return xs.length ? xs.filter((s) => s.kit).length / xs.length : 0;
  }) as [number, number];
}

/** Share of each neighbourhood that is truly qualified. */
export function qualifiedShare(students: Student[]): [number, number] {
  return [0, 1].map((g) => {
    const xs = students.filter((s) => s.group === g);
    return xs.length ? xs.filter((s) => s.qualified).length / xs.length : 0;
  }) as [number, number];
}

/** Everything the activity needs for one combination of fixes. */
export type Setup = { model: Model; scores: number[] };

export function setupFor(data: Data, fix: Fix): Setup {
  const model = train(data.train, fix);
  return { model, scores: data.test.map((s) => score(model, s)) };
}

/** All four combinations of the two data fixes, keyed "rebalance,dropKit" as "00" … "11". */
export function allSetups(data: Data): Record<string, Setup> {
  const out: Record<string, Setup> = {};
  for (const rebalance of [false, true])
    for (const dropKit of [false, true]) out[key({ rebalance, dropKit })] = setupFor(data, { rebalance, dropKit });
  return out;
}

export const key = (f: Fix) => `${f.rebalance ? 1 : 0}${f.dropKit ? 1 : 0}`;
