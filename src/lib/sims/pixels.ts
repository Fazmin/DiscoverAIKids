/**
 * Pictures as numbers, for World 3 (How AI Sees). Pictures are drawn from a few simple
 * shapes and turned into a grid of colour numbers ("rasterised"), the way a camera turns
 * light into pixels. Edges are where a number changes; corners are where edges meet.
 */

export type Shape = (
  | { circle: [cx: number, cy: number, r: number] }
  | { ellipse: [cx: number, cy: number, rx: number, ry: number] }
  | { rect: [x: number, y: number, w: number, h: number] }
  | { poly: [x: number, y: number][] }
) & {
  /** Colour number (an index into the picture's palette). */
  c: number;
  /** Shape Hunt: set false for shapes whose corners don't count (like the ground). */
  corners?: boolean;
};

export type Swatch = { color: string; name: string };

/** Is the point (x, y) inside the shape? */
export function inside(s: Shape, x: number, y: number): boolean {
  if ('circle' in s) {
    const [cx, cy, r] = s.circle;
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }
  if ('ellipse' in s) {
    const [cx, cy, rx, ry] = s.ellipse;
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  }
  if ('rect' in s) {
    const [rx, ry, w, h] = s.rect;
    return x >= rx && x <= rx + w && y >= ry && y <= ry + h;
  }
  // Ray casting: count how many polygon sides a ray to the right crosses.
  const pts = s.poly;
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * Turns shapes into a grid of colour numbers: one sample in the middle of each pixel.
 * Later shapes paint over earlier ones. `scale` is how many shape units one pixel covers.
 */
export function rasterize(shapes: Shape[], width: number, height: number, scale = 1, background = 0): number[][] {
  const grid: number[][] = [];
  for (let y = 0; y < height; y++) {
    const row: number[] = [];
    for (let x = 0; x < width; x++) {
      const px = (x + 0.5) * scale;
      const py = (y + 0.5) * scale;
      let c = background;
      for (const s of shapes) if (inside(s, px, py)) c = s.c;
      row.push(c);
    }
    grid.push(row);
  }
  return grid;
}

/** An "edge finder": marks each pixel whose number differs from the pixel to its right or below. */
export function edgeMap(grid: number[][]): boolean[][] {
  return grid.map((row, y) =>
    row.map((v, x) => (x + 1 < row.length && row[x + 1] !== v) || (y + 1 < grid.length && grid[y + 1][x] !== v)),
  );
}

/** The corners of a shape that a child can tap (circles and ellipses have none). */
export function cornersOf(s: Shape): [number, number][] {
  if (s.corners === false) return [];
  if ('rect' in s) {
    const [x, y, w, h] = s.rect;
    return [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ];
  }
  if ('poly' in s) return s.poly.map(([x, y]) => [x, y]);
  return [];
}

/** The closest point within `radius`, or -1. */
export function nearest(points: [number, number][], x: number, y: number, radius: number): number {
  let best = -1;
  let bestD = radius * radius;
  points.forEach(([px, py], i) => {
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

// ---------------------------------------------------------------- colours

const rgb = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** How light a colour is, as a whole number from 0 (black) to 9 (white). */
export function brightness(hex: string): number {
  const [r, g, b] = rgb(hex);
  return Math.round(((0.299 * r + 0.587 * g + 0.114 * b) / 255) * 9);
}

/** Dark text on light colours, light text on dark ones. */
export const inkFor = (hex: string) => (brightness(hex) >= 5 ? '#1E2245' : '#FFFFFF');

// ---------------------------------------------------------------- Pixel Zoom pictures (24 × 24)

export type PixelArt = { label: string; size: number; palette: Swatch[]; shapes: Shape[]; /** where zooming in heads to */ focus: [number, number] };

export const PICTURES: Record<string, PixelArt> = {
  apple: {
    label: 'an apple',
    size: 24,
    palette: [
      { color: '#E6F3FF', name: 'pale blue' },
      { color: '#E53935', name: 'red' },
      { color: '#A8201F', name: 'dark red' },
      { color: '#43A047', name: 'green' },
      { color: '#7A4A21', name: 'brown' },
      { color: '#FFFFFF', name: 'white' },
    ],
    shapes: [
      { circle: [9.6, 14.6, 7.6], c: 2 },
      { circle: [15.4, 14.6, 7.6], c: 2 },
      { circle: [9, 14, 7], c: 1 },
      { circle: [15, 14, 7], c: 1 },
      { circle: [7.6, 11, 1.9], c: 5 },
      { rect: [11.2, 3, 1.8, 6], c: 4 },
      { poly: [[13, 6.5], [15.5, 3.2], [19.5, 3.2], [17, 6.8]], c: 3 },
    ],
    focus: [12.5, 7],
  },
  fish: {
    label: 'a fish',
    size: 24,
    palette: [
      { color: '#CFEFFF', name: 'light blue' },
      { color: '#FF8A2B', name: 'orange' },
      { color: '#D35400', name: 'dark orange' },
      { color: '#FFFFFF', name: 'white' },
      { color: '#1E2245', name: 'black' },
      { color: '#8FD3F4', name: 'blue' },
    ],
    shapes: [
      { circle: [4.5, 4.5, 1.6], c: 5 },
      { circle: [7, 2, 1.1], c: 5 },
      { poly: [[1.5, 6.5], [8.5, 12.5], [1.5, 18.5]], c: 2 },
      { poly: [[10, 8], [13, 3.5], [17, 8]], c: 2 },
      { ellipse: [13.5, 12.5, 8.5, 6], c: 1 },
      { rect: [10, 7, 2, 11], c: 3 },
      { circle: [18, 11, 1.8], c: 3 },
      { circle: [18.4, 11.2, 0.95], c: 4 },
      { poly: [[12.5, 14], [16.5, 16], [12.5, 18]], c: 2 },
      { poly: [[11, 18], [14, 21.5], [15.5, 18]], c: 2 },
    ],
    focus: [18, 11],
  },
  cat: {
    label: 'a cat',
    size: 24,
    palette: [
      { color: '#FFF1D6', name: 'cream' },
      { color: '#9AA0B5', name: 'grey' },
      { color: '#5C6378', name: 'dark grey' },
      { color: '#FF9EB5', name: 'pink' },
      { color: '#5CC46A', name: 'green' },
      { color: '#1E2245', name: 'black' },
    ],
    shapes: [
      { poly: [[4, 3], [11, 8], [5, 12]], c: 2 },
      { poly: [[20, 3], [13, 8], [19, 12]], c: 2 },
      { poly: [[5.5, 5.5], [9, 8.5], [6, 10.5]], c: 3 },
      { poly: [[18.5, 5.5], [15, 8.5], [18, 10.5]], c: 3 },
      { ellipse: [12, 14, 9, 8], c: 1 },
      { circle: [8.5, 12.5, 1.9], c: 4 },
      { circle: [15.5, 12.5, 1.9], c: 4 },
      { rect: [8.1, 11.2, 0.8, 2.6], c: 5 },
      { rect: [15.1, 11.2, 0.8, 2.6], c: 5 },
      { poly: [[10.6, 15.2], [13.4, 15.2], [12, 17]], c: 3 },
    ],
    focus: [8.5, 12.5],
  },
};

/** A picture's grid of colour numbers. */
export const pictureGrid = (art: PixelArt) => rasterize(art.shapes, art.size, art.size);

// ---------------------------------------------------------------- Shape Hunt (a 600 × 340 scene)

export type Scene = { width: number; height: number; palette: Swatch[]; shapes: (Shape & { name?: string })[] };

export const SHAPE_SCENE: Scene = {
  width: 600,
  height: 340,
  palette: [
    { color: '#DDF1FF', name: 'sky' },
    { color: '#8BD17C', name: 'grass' },
    { color: '#F25C54', name: 'red' },
    { color: '#FFB703', name: 'orange' },
    { color: '#9B6BFF', name: 'purple' },
    { color: '#FFD84D', name: 'yellow' },
  ],
  shapes: [
    { rect: [0, 270, 600, 70], c: 1, corners: false, name: 'ground' },
    { circle: [535, 62, 38], c: 5, name: 'sun' },
    { rect: [40, 150, 120, 120], c: 2, name: 'square' },
    { poly: [[230, 270], [310, 135], [390, 270]], c: 3, name: 'triangle' },
    { poly: [[500, 128], [552, 192], [500, 256], [448, 192]], c: 4, name: 'kite' },
  ],
};

// ---------------------------------------------------------------- Pixel Painter

/** The painter's colours: the number is the colour, and 0 (white) also rubs out. */
export const PAINT: Swatch[] = [
  { color: '#FFFFFF', name: 'white' },
  { color: '#E53935', name: 'red' },
  { color: '#FFC23D', name: 'yellow' },
  { color: '#2BB673', name: 'green' },
  { color: '#3B82F6', name: 'blue' },
  { color: '#1E2245', name: 'black' },
];

/** Reads target rows like "01100110" into numbers (unknown characters become 0). */
export function parseTarget(rows: string[], size = 8, colours = PAINT.length): number[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const n = Number((rows[y] ?? '')[x]);
      return Number.isInteger(n) && n >= 0 && n < colours ? n : 0;
    }),
  );
}

/** How close a painting is to its target. */
export function compare(target: number[][], painted: number[][]) {
  let total = 0;
  let right = 0;
  let wrong = 0;
  target.forEach((row, y) =>
    row.forEach((t, x) => {
      const p = painted[y]?.[x] ?? 0;
      if (t !== 0) {
        total += 1;
        if (p === t) right += 1;
      }
      if (p !== 0 && p !== t) wrong += 1;
    }),
  );
  return { total, right, wrong, done: right === total && wrong === 0 };
}

export const countPainted = (grid: number[][]) => grid.reduce((n, row) => n + row.filter((v) => v !== 0).length, 0);
