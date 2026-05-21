import { describe, expect, it } from 'vitest';
import { GENRES, RATINGS, SHOWS, USERS, buildFeed, cloneRatings, predict, similarities, similarity, sum, watchChance } from './cf';

const ANA = USERS.indexOf('Ana');
const col = (title: string) => SHOWS.findIndex((s) => s.title === title);

describe('ratings grid', () => {
  it('is about 8 people × 10 shows with gaps, and every genre has two shows', () => {
    expect(RATINGS).toHaveLength(8);
    expect(RATINGS.every((r) => r.length === SHOWS.length)).toBe(true);
    expect(SHOWS).toHaveLength(10);
    expect(RATINGS.flat().filter((v) => v === null).length).toBeGreaterThan(20);
    for (const g of GENRES) expect(SHOWS.filter((s) => s.genre === g)).toHaveLength(2);
  });
});

describe('similarity', () => {
  it('is +1 for the same taste, −1 for opposite taste, 0 with nothing in common', () => {
    expect(similarity([5, 1, null], [4, 2, 5]).sim).toBeCloseTo(1, 10);
    expect(similarity([5, 1], [1, 5]).sim).toBeCloseTo(-1, 10);
    expect(similarity([5, null], [null, 4])).toEqual({ sim: 0, shared: 0 });
    // 3★ means "neutral", so all-3 ratings carry no signal.
    expect(similarity([5, 1], [3, 3]).sim).toBe(0);
  });

  it('finds people like Ana, and people with the opposite taste', () => {
    const s = similarities(RATINGS, ANA);
    expect(USERS[s[0].user]).toBe('Ben');
    expect(s[0].sim).toBeGreaterThan(0.9);
    expect(USERS[s.at(-1)!.user]).toBe('Gus');
    expect(s.at(-1)!.shared).toBe(1); // a "perfectly opposite" score from one shared show
    expect(s.find((x) => USERS[x.user] === 'Chloe')!.sim).toBeLessThan(-0.9);
  });
});

describe('prediction', () => {
  it('averages the most similar people who rated the show, weighted by similarity', () => {
    const p = predict(RATINGS, ANA, col('Orbit High'))!;
    expect(p.parts.map((x) => USERS[x.user])).toEqual(['Ben', 'Dev']);
    const manual = (p.parts[0].sim * 4 + p.parts[1].sim * 5) / (p.parts[0].sim + p.parts[1].sim);
    expect(p.value).toBeCloseTo(manual, 10);
    expect(sum(p)).toMatch(/^\(0\.\d\d×4 \+ 0\.\d\d×5\) ÷ \(0\.\d\d \+ 0\.\d\d\) = 4\.\d$/);
  });

  it('never uses people with opposite taste, and uses at most 3', () => {
    for (let s = 0; s < SHOWS.length; s++) {
      const p = predict(RATINGS, ANA, s);
      if (!p) continue;
      expect(p.parts.length).toBeLessThanOrEqual(3);
      expect(p.parts.every((x) => x.sim > 0)).toBe(true);
    }
  });

  it('has nothing to say when no similar person rated the show (cold start)', () => {
    const gus = USERS.indexOf('Gus');
    expect(predict(RATINGS, gus, col('Code Breakers'))).toBeNull();
  });

  it('changes when a rating changes', () => {
    const r = cloneRatings(RATINGS);
    const before = predict(r, ANA, col('Orbit High'))!.value;
    r[USERS.indexOf('Ben')][col('Orbit High')] = 1;
    const after = predict(r, ANA, col('Orbit High'))!.value;
    expect(after).toBeLessThan(before - 1);
    // Ana's own ratings change who her neighbours are.
    const r2 = cloneRatings(RATINGS);
    r2[ANA][col('Laugh Lab')] = 5;
    expect(similarities(r2, ANA)[0].user).not.toBe(similarities(RATINGS, ANA)[0].user);
    expect(RATINGS[ANA][col('Laugh Lab')]).toBe(2); // the original is untouched
  });
});

describe('the feed objective', () => {
  it('maps stars to a chance of watching', () => {
    expect(watchChance(1)).toBe(0);
    expect(watchChance(5)).toBe(1);
    expect(watchChance(3)).toBe(0.5);
  });

  it('time watched fills the feed with long shows from few genres; variety spreads it out', () => {
    const time = buildFeed(RATINGS, ANA, 0);
    const mixed = buildFeed(RATINGS, ANA, 1);
    expect(time.items).toHaveLength(4);
    expect(time.genres).toBe(2);
    expect(mixed.genres).toBe(4);
    expect(time.minutes).toBeGreaterThan(mixed.minutes + 20);
    expect(time.avgStars).toBeGreaterThan(mixed.avgStars);
    expect(time.items.every((i) => RATINGS[ANA][i.show] === null)).toBe(true);
  });

  it('moves gradually between the two', () => {
    const genres = [0, 0.25, 0.5, 0.75, 1].map((v) => buildFeed(RATINGS, ANA, v).genres);
    for (let i = 1; i < genres.length; i++) expect(genres[i]).toBeGreaterThanOrEqual(genres[i - 1]);
    expect(genres[1]).toBe(3);
  });
});
