import { describe, expect, it } from 'vitest';
import { INTERESTS, SLOTS, TOPICS, likes, runFeed } from './feed';

describe('feed loop', () => {
  it('fills every slot every day', () => {
    for (const c of [
      { explore: 0, follow: [] },
      { explore: 0.5, follow: [1, 2, 3, 4, 5] },
      { explore: 0.3, follow: [0] },
    ])
      for (const d of runFeed(12, c)) expect(d.slots.reduce((a, b) => a + b, 0)).toBe(SLOTS);
  });

  it('starts with a mix and, optimising only for engagement, narrows to one or two topics', () => {
    const days = runFeed(20);
    expect(days[0].topics).toBe(TOPICS.length);
    expect(days[19].topics).toBeLessThanOrEqual(2);
    expect(days[19].slots[0]).toBeGreaterThanOrEqual(8); // the favourite takes over
    expect(days[19].covered).toBeLessThan(likes().length);
    expect(days[19].minutes).toBeGreaterThan(days[0].minutes); // and watch time went up
  });

  it('never learns about topics it stopped showing', () => {
    const last = runFeed(20).at(-1)!;
    const music = TOPICS.findIndex((t) => t.name === 'Music');
    expect(last.slots[music]).toBe(0);
    expect(last.shown[music]).toBeLessThan(6); // its estimate rests on a handful of posts
    expect(last.shown[0]).toBeGreaterThan(150);
    expect(last.estimate[0]).toBeCloseTo(INTERESTS[0], 1);
  });

  it('exploring keeps more topics in the feed, for a little less watch time', () => {
    const plain = runFeed(20);
    const explore = runFeed(20, { explore: 0.3, follow: [] });
    expect(explore[19].topics).toBeGreaterThanOrEqual(4);
    const total = (ds: { minutes: number }[]) => ds.reduce((a, d) => a + d.minutes, 0);
    expect(total(explore)).toBeLessThan(total(plain));
  });

  it("following your own interests keeps all of them in the feed", () => {
    const own = likes().filter((t) => t !== 0);
    const days = runFeed(20, { explore: 0, follow: own });
    expect(days[19].covered).toBe(likes().length);
    for (const d of days) for (const t of own) expect(d.slots[t]).toBeGreaterThanOrEqual(1);
  });

  it('is deterministic', () => {
    expect(runFeed(15, { explore: 0.2, follow: [2] })).toEqual(runFeed(15, { explore: 0.2, follow: [2] }));
  });
});
