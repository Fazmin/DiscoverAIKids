import { describe, expect, it } from 'vitest';
import { SCENES, VIEW, clueCount, isFake, truth } from './detective';

describe('real or fake scenes', () => {
  it('has fake scenes with clues and at least one real scene with none', () => {
    expect(SCENES.filter(isFake).length).toBeGreaterThanOrEqual(3);
    expect(SCENES.filter((s) => !isFake(s)).length).toBeGreaterThanOrEqual(1);
    for (const s of SCENES) expect(truth(s)).toBe(clueCount(s) > 0 ? 'fake' : 'real');
  });

  it('every scene also has places that look fine, so not everything is a clue', () => {
    for (const s of SCENES) expect(s.spots.some((p) => !p.clue), s.id).toBe(true);
  });

  it('spots sit inside the picture, are big enough to tap and do not overlap', () => {
    // The picture is shown at least 1.3× the viewBox, so r ≥ 25 gives a 64 px target.
    for (const s of SCENES) {
      expect(new Set(s.spots.map((p) => p.id)).size, s.id).toBe(s.spots.length);
      for (const p of s.spots) {
        expect(p.r, `${s.id}/${p.id}`).toBeGreaterThanOrEqual(25);
        expect(p.x - p.r * 0.6).toBeGreaterThanOrEqual(0);
        expect(p.x + p.r * 0.6).toBeLessThanOrEqual(VIEW.w);
        expect(p.y - p.r * 0.6).toBeGreaterThanOrEqual(0);
        expect(p.y + p.r * 0.6).toBeLessThanOrEqual(VIEW.h);
      }
      for (const a of s.spots)
        for (const b of s.spots)
          if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${s.id}: ${a.id}/${b.id}`).toBeGreaterThan(a.r + b.r);
    }
  });

  it('has five clues to find in total', () => {
    expect(SCENES.reduce((n, s) => n + clueCount(s), 0)).toBe(5);
  });
});
