import { describe, expect, it } from 'vitest';
import { CATALOG, bestPicks, bubbleShelf, feedback, isBubble, moreOfTheSame, rate, somethingNew, streak, tagCounts, type Show } from './recommend';

const show = (title: string, ...tags: string[]): Show => ({ title, emoji: '📺', tags });
const zara = [show('Moon Trip', 'space'), show('Rocket Club', 'space'), show('Puppy School', 'animals')];

describe('recommender scoring', () => {
  it('counts how many liked shows have each tag', () => {
    expect(tagCounts(zara)).toEqual({ space: 2, animals: 1 });
    expect(tagCounts([show('Space Dogs', 'space', 'animals', 'space')])).toEqual({ space: 1, animals: 1 });
  });

  it('a show with the most-liked tag is a great guess', () => {
    expect(rate(zara, show('Star Hunt', 'space'))).toMatchObject({ verdict: 'great', tag: 'space', count: 2, top: 'space', topCount: 2 });
  });

  it('a show sharing a less-liked tag is close, and one sharing nothing is a miss', () => {
    expect(rate(zara, show('Lion Cubs', 'animals'))).toMatchObject({ verdict: 'close', tag: 'animals', count: 1 });
    expect(rate(zara, show('Taco Time', 'cooking'))).toMatchObject({ verdict: 'miss', tag: null, count: 0 });
  });

  it('a show with two tags is rated by its best one', () => {
    expect(rate(zara, show('Space Dogs', 'animals', 'space')).verdict).toBe('great');
  });

  it('ties for the most-liked tag are all great', () => {
    const leo = [show('A', 'sports'), show('B', 'music')];
    expect(rate(leo, show('C', 'music')).verdict).toBe('great');
    expect(rate(leo, show('D', 'sports')).verdict).toBe('great');
  });

  it('picks the best shows from a shelf', () => {
    const shelf = [show('Star Hunt', 'space'), show('Lion Cubs', 'animals'), show('Bike Race', 'sports')];
    expect(bestPicks(zara, shelf).map((s) => s.title)).toEqual(['Star Hunt']);
  });

  it('explains why, in kid words', () => {
    const star = show('Star Hunt', 'space');
    expect(feedback('Zara', rate(zara, star), star)).toBe('Zara liked two space shows, so a space show is a good guess!');
    const lion = show('Lion Cubs', 'animals');
    expect(feedback('Zara', rate(zara, lion), lion)).toContain('one animal show');
    const art = show('Paint Splash', 'art');
    expect(feedback('Zara', rate(zara, art), art)).toContain("didn't watch any art shows");
  });
});

describe('filter bubble', () => {
  it('has five shows of every kind', () => {
    const kinds = new Map<string, number>();
    for (const s of CATALOG) kinds.set(s.tags[0], (kinds.get(s.tags[0]) ?? 0) + 1);
    expect([...kinds.values()].every((n) => n === 5)).toBe(true);
    expect(new Set(CATALOG.map((s) => s.title)).size).toBe(CATALOG.length);
  });

  it('starts with a mix of kinds', () => {
    const shelf = bubbleShelf([], 5, 3);
    expect(shelf).toHaveLength(5);
    expect(new Set(shelf.map((s) => s.tags[0])).size).toBe(5);
    expect(isBubble(shelf)).toBe(false);
  });

  it('narrows to one kind after "more of the same", then a new kind pops the bubble', () => {
    const watched: Show[] = [CATALOG[0]];
    const sizes = [];
    while (!isBubble(bubbleShelf(watched, 5, 3))) {
      const same = bubbleShelf(watched, 5, 3).filter((s) => s.tags[0] === 'animals').length;
      sizes.push(same);
      watched.push(moreOfTheSame(watched)!);
      expect(watched.length).toBeLessThan(10);
    }
    expect(sizes).toEqual([2, 3, 4]);
    expect(streak(watched)).toEqual({ kind: 'animals', n: 4 });
    expect(new Set(watched).size).toBe(watched.length); // no repeats while unseen shows remain

    watched.push(somethingNew(watched, 3));
    expect(watched.at(-1)!.tags[0]).not.toBe('animals');
    expect(isBubble(bubbleShelf(watched, 5, 3))).toBe(false);
  });

  it('is the same every time (seeded)', () => {
    expect(bubbleShelf([CATALOG[7]], 5, 9)).toEqual(bubbleShelf([CATALOG[7]], 5, 9));
    expect(somethingNew([CATALOG[7]], 9)).toBe(somethingNew([CATALOG[7]], 9));
  });
});
