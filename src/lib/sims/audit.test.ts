import { describe, expect, it } from 'vitest';
import {
  FEATURES,
  MIN_PICKS,
  PLACES,
  TOLERANCE,
  allSetups,
  audit,
  checks,
  checksMet,
  fillPlaces,
  key,
  kitShare,
  makeData,
  missGap,
  pickGap,
  qualifiedShare,
  sampleWeights,
} from './audit';

const data = makeData();
const setups = allSetups(data);
const at = (k: string, t?: [number, number]) => {
  const s = setups[k];
  const f = fillPlaces(s.scores);
  const th = t ?? ([f, f] as [number, number]);
  return { a: audit(data.test, s.scores, th), th, model: s.model };
};

describe('bias audit data (a pretend club)', () => {
  it('is the same every time', () => {
    expect(makeData()).toEqual(makeData());
    expect(makeData(8)).not.toEqual(makeData());
  });

  it('trains on past years that were mostly Hillside and favoured Hillside', () => {
    const hill = data.train.filter((s) => s.group === 0);
    const river = data.train.filter((s) => s.group === 1);
    expect(hill.length / data.train.length).toBeCloseTo(0.75, 2);
    const rate = (xs: typeof hill) => xs.filter((s) => s.pastPick).length / xs.length;
    expect(rate(hill)).toBeGreaterThan(rate(river) * 3);
  });

  it('audits 200 applicants from each neighbourhood', () => {
    expect(data.test.filter((s) => s.group === 0)).toHaveLength(200);
    expect(data.test.filter((s) => s.group === 1)).toHaveLength(200);
  });

  it('the kit is far more common in Hillside, so it can stand in for neighbourhood', () => {
    const [h, r] = kitShare(data.test);
    expect(h).toBeGreaterThan(0.6);
    expect(r).toBeLessThan(0.2);
    // The model never gets the neighbourhood as an input.
    expect(FEATURES as readonly string[]).not.toContain('group');
  });

  it('fewer Riverside students are ready right now (less practice at home), but not zero', () => {
    const [h, r] = qualifiedShare(data.test);
    expect(h - r).toBeGreaterThan(0.08);
    expect(r).toBeGreaterThan(0.25);
  });

  it('rebalancing makes neighbourhood and past outcome independent in the weighted data', () => {
    const w = sampleWeights(data.train, true);
    const rate = (g: number) => {
      let picked = 0;
      let all = 0;
      data.train.forEach((s, i) => {
        if (s.group !== g) return;
        all += w[i];
        if (s.pastPick) picked += w[i];
      });
      return picked / all;
    };
    expect(rate(0)).toBeCloseTo(rate(1), 6);
    expect(sampleWeights(data.train, false).every((x) => x === 1)).toBe(true);
  });
});

describe('the audit', () => {
  it('fills the places with one threshold', () => {
    const s = setups['00'].scores;
    const t = fillPlaces(s);
    expect(s.filter((x) => x >= t).length).toBeLessThanOrEqual(PLACES);
    expect(s.filter((x) => x >= t - 1).length).toBeGreaterThan(PLACES);
    expect(at('00').a.picked).toBeGreaterThanOrEqual(MIN_PICKS);
  });

  it('as trained, it misses far more qualified Riverside students', () => {
    const { a, model } = at('00');
    expect(a.groups[1].missRate).toBeGreaterThan(a.groups[0].missRate);
    expect(missGap(a)).toBeGreaterThanOrEqual(25);
    expect(pickGap(a)).toBeGreaterThanOrEqual(25);
    expect(model.weights.kit).toBeGreaterThan(model.weights.puzzle);
  });

  it('rebalancing shrinks the kit weight and the gap, but does not close it', () => {
    const before = at('00');
    const after = at(key({ rebalance: true, dropKit: false }));
    expect(after.model.weights.kit).toBeLessThan(before.model.weights.kit);
    expect(missGap(after.a)).toBeLessThan(missGap(before.a));
    expect(missGap(after.a)).toBeGreaterThan(TOLERANCE);
  });

  it('removing the proxy evens out missed students, but pick rates still differ', () => {
    for (const k of ['01', '11']) {
      const { a, th, model } = at(k);
      expect(model.weights.kit).toBe(0);
      const c = checks(a, th);
      expect(c).toMatchObject({ equalMisses: true, sameRule: true, fits: true, equalPicks: false });
    }
  });

  it('by the old yardstick it gets worse; by who is truly qualified it gets better', () => {
    const before = at('00').a;
    const after = at('01').a;
    expect(after.matchesPast).toBeLessThan(before.matchesPast);
    expect(after.rightAboutQualified).toBeGreaterThan(before.rightAboutQualified);
  });

  it('separate thresholds can equalise pick rates while filling the club', () => {
    let found: [number, number] | null = null;
    for (let t0 = 0; t0 <= 100 && !found; t0++)
      for (let t1 = 0; t1 <= 100 && !found; t1++) {
        const c = checks(audit(data.test, setups['01'].scores, [t0, t1]), [t0, t1]);
        if (c.equalPicks && c.fits) found = [t0, t1];
      }
    expect(found).not.toBeNull();
    expect(found![0]).toBeGreaterThan(found![1]);
  });

  it('no combination of fixes and thresholds meets every check: the definitions conflict', () => {
    let best = 0;
    for (const s of Object.values(setups))
      for (let t0 = 0; t0 <= 100; t0++)
        for (let t1 = 0; t1 <= 100; t1++) best = Math.max(best, checksMet(checks(audit(data.test, s.scores, [t0, t1]), [t0, t1])));
    expect(best).toBe(3);
  });
});
