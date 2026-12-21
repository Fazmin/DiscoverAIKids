// Plays GuideBit to completion: for each maze it first runs any preset (buggy) program
// to see the bump, clears it, taps the arrows of a shortest path, and runs it.

const STEP = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

/** Breadth-first search from Bit ('B') to the star ('G'); '#' and 'o' block the way. */
function shortestPath(rows) {
  const at = (x, y) => (rows[y] ?? '')[x] ?? '#';
  let start = null;
  rows.forEach((r, y) => [...r].forEach((c, x) => (start ??= c === 'B' || '<>^v'.includes(c) ? [x, y] : null)));
  const prev = new Map([[start.join(','), null]]);
  const queue = [start];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (at(x, y) === 'G') {
      const moves = [];
      for (let k = `${x},${y}`; prev.get(k); k = prev.get(k).from) moves.unshift(prev.get(k).d);
      return moves;
    }
    for (const [d, [dx, dy]] of Object.entries(STEP)) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if ('#oO'.includes(at(nx, ny)) || prev.has(key)) continue;
      prev.set(key, { from: `${x},${y}`, d });
      queue.push([nx, ny]);
    }
  }
  throw new Error('GuideBit solver: maze has no path to the star');
}

export default async function (page, props) {
  const root = page.locator('.guide-bit');
  const levels = props.levels ?? [];
  for (let i = 0; i < levels.length; i++) {
    await page.locator(`.guide-bit[data-level="${i}"]`).waitFor();
    if (levels[i].program?.length) {
      await root.locator('.run-btn').click();
      await page.locator('.guide-bit:not([data-status="running"])').waitFor({ timeout: 20000 });
    }
    await root.locator('.clear-btn').click();
    for (const move of shortestPath(levels[i].grid)) {
      await root.locator(`.palette [data-move="${move}"]`).click();
      await page.waitForTimeout(60);
    }
    await root.locator('.run-btn').click();
    await page.locator('.guide-bit[data-status="goal"]').waitFor({ timeout: 30000 });
    if (i < levels.length - 1) await root.locator('.next-level').click();
  }
}
