import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brightness, compare, cornersOf, countPainted, edgeMap, inside, nearest, PAINT, parseTarget, PICTURES, pictureGrid, rasterize, SHAPE_SCENE } from './pixels';

describe('pictures as numbers', () => {
  it('knows when a point is inside a shape', () => {
    expect(inside({ circle: [5, 5, 2], c: 1 }, 5, 6.5)).toBe(true);
    expect(inside({ circle: [5, 5, 2], c: 1 }, 7.5, 7.5)).toBe(false);
    expect(inside({ rect: [0, 0, 4, 2], c: 1 }, 3, 1)).toBe(true);
    expect(inside({ poly: [[0, 0], [10, 0], [0, 10]], c: 1 }, 2, 2)).toBe(true);
    expect(inside({ poly: [[0, 0], [10, 0], [0, 10]], c: 1 }, 8, 8)).toBe(false);
  });

  it('turns shapes into a grid of colour numbers, later shapes on top', () => {
    const g = rasterize([{ rect: [0, 0, 4, 4], c: 1 }, { rect: [2, 0, 2, 4], c: 2 }], 4, 4);
    expect(g[0]).toEqual([1, 1, 2, 2]);
    expect(g).toHaveLength(4);
  });

  it('finds edges where the numbers change', () => {
    const e = edgeMap([
      [0, 0, 1],
      [0, 0, 1],
      [0, 0, 0],
    ]);
    expect(e[0]).toEqual([false, true, false]);
    expect(e[1]).toEqual([false, true, true]);
    expect(e[2]).toEqual([false, false, false]);
  });

  it('measures brightness from 0 (black) to 9 (white)', () => {
    expect(brightness('#000000')).toBe(0);
    expect(brightness('#FFFFFF')).toBe(9);
    expect(brightness('#E53935')).toBeGreaterThan(2);
    expect(brightness('#E53935')).toBeLessThan(6);
  });

  it('every built-in picture uses only its own colours, and more than two of them', () => {
    for (const [name, art] of Object.entries(PICTURES)) {
      const used = new Set(pictureGrid(art).flat());
      expect(Math.max(...used), name).toBeLessThan(art.palette.length);
      expect(used.size, name).toBeGreaterThan(2);
      expect(art.focus[0]).toBeLessThan(art.size);
    }
  });
});

describe('Shape Hunt', () => {
  const corners = SHAPE_SCENE.shapes.flatMap((s) => cornersOf(s));

  it('counts corners on squares, triangles and kites, but not circles or the ground', () => {
    expect(corners).toHaveLength(11);
    expect(cornersOf({ circle: [0, 0, 5], c: 1 })).toEqual([]);
  });

  it('keeps the 64 px tap targets apart and inside the picture', () => {
    for (let i = 0; i < corners.length; i++) {
      const [x, y] = corners[i];
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(SHAPE_SCENE.width);
      expect(y).toBeLessThanOrEqual(SHAPE_SCENE.height);
      for (let j = i + 1; j < corners.length; j++) expect(Math.hypot(x - corners[j][0], y - corners[j][1])).toBeGreaterThanOrEqual(64);
    }
  });

  it('finds the nearest corner within a forgiving radius', () => {
    expect(nearest(corners, 45, 155, 46)).toBe(0);
    expect(nearest(corners, 300, 60, 46)).toBe(-1);
  });
});

describe('Pixel Painter', () => {
  const heart = parseTarget(['01100110', '11111111']);

  it('reads target rows, treating anything unknown as 0', () => {
    expect(heart[0]).toEqual([0, 1, 1, 0, 0, 1, 1, 0]);
    expect(heart[7]).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(parseTarget(['9x1'])[0].slice(0, 3)).toEqual([0, 0, 1]);
  });

  it('compares a painting with its target', () => {
    const painted = heart.map((r) => [...r]);
    expect(compare(heart, painted)).toMatchObject({ total: 12, right: 12, wrong: 0, done: true });
    painted[0][1] = 0;
    painted[7][7] = 2;
    expect(compare(heart, painted)).toMatchObject({ right: 11, wrong: 1, done: false });
    expect(countPainted(painted)).toBe(12);
  });
});

// Authored Pixel Painter targets use only the painter's colours, and the colours offered.
const bundlePath = 'content-dist/content.json';
type ActivityStep = { type: string; component?: string; props?: Record<string, any> };
const painters = existsSync(bundlePath)
  ? (JSON.parse(readFileSync(bundlePath, 'utf8')).lessons as { id: string; steps: ActivityStep[] }[]).flatMap((l) =>
      l.steps.filter((s) => s.type === 'activity' && s.component === 'PixelPainter').map((s) => ({ lesson: l.id, props: s.props ?? {} })),
    )
  : [];

describe('authored Pixel Painter targets', () => {
  for (const { lesson, props } of painters.filter((p) => p.props.target)) {
    it(`${lesson}: the target can be painted with the colours offered`, () => {
      const rows: string[] = props.target;
      expect(rows).toHaveLength(8);
      for (const r of rows) expect(r).toMatch(new RegExp(`^[0-${PAINT.length - 1}]{8}$`));
      const offered: number[] = props.colors ?? PAINT.map((_, i) => i);
      for (const v of new Set(rows.join('').split('').map(Number))) expect(v === 0 || offered.includes(v)).toBe(true);
    });
  }
});
