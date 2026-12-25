<!--
  Watch search spread through a maze. Pick breadth-first, depth-first (or A*), then
  step, play or run to the end: explored cells, the frontier and the path found are
  coloured, with live counts. Walls can be edited (click or drag, or use the arrow
  keys and Space), and every search is compared on the same maze.

  props: {
    algorithms?: ('bfs' | 'dfs' | 'astar')[]   // offered, default ['bfs', 'dfs']
    require?: ('bfs' | 'dfs' | 'astar')[]      // must each reach the goal once, default = algorithms
    maze?: string[]                            // rows of '#', '.', 'S', 'G'; default: the built-in maze
  }
  metrics: { bfsExplored, bfsPath, dfsExplored, dfsPath, astarExplored, astarPath, wallsEdited, noPath }
           (0 for an algorithm not run; noPath is 1 once a search proved there is no way through)
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import { reducedMotion } from './parts/motion';
  import { ALGOS, DEFAULT_GRID, parseMaze, pathLength, startSearch, stepSearch, toggleWall, type Algo, type Grid, type Search } from '$lib/sims/search';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const offered: Algo[] = props.algorithms ?? ['bfs', 'dfs'];
  // svelte-ignore state_referenced_locally
  const required: Algo[] = props.require ?? offered;
  // svelte-ignore state_referenced_locally
  const original: Grid = props.maze ? parseMaze(props.maze) : DEFAULT_GRID;
  const algos = ALGOS.filter((a) => offered.includes(a.id));
  const SPEEDS = [0.2, 0.5, 1, 3, 8];
  const CELL = 28;

  let grid = $state<Grid>(original);
  let algo = $state<Algo>(offered[0]);
  let search: Search = startSearch(original, offered[0]);
  let version = $state(0);
  let playing = $state(false);
  let speed = $state(2);
  let editing = $state(false);
  let cursor = $state(original.start);
  let results = $state<Partial<Record<Algo, { explored: number; path: number; found: boolean }>>>({});
  let wallsEdited = 0;
  let noPath = 0;
  let message = $state({ mood: 'talk', text: 'Choose a search, then press Step or Play to watch it explore the maze.' });

  const n = $derived(grid.cols * grid.rows);
  const view = $derived.by(() => {
    void version;
    const s = search;
    const frontier = new Set(s.frontier.filter((c) => !s.explored.has(c)));
    const path = new Set(s.path);
    return { status: s.status, explored: s.explored.size, frontier, path, current: s.current, pathLen: pathLength(s), pathCells: s.path };
  });
  const cells = $derived(
    Array.from({ length: n }, (_, i) => {
      const k = grid.walls[i]
        ? 'wall'
        : view.path.has(i)
          ? 'path'
          : i === view.current
            ? 'current'
            : search.explored.has(i)
              ? 'explored'
              : view.frontier.has(i)
                ? 'frontier'
                : 'open';
      return k;
    }),
  );
  const pathPoints = $derived(view.pathCells.map((c) => `${(c % grid.cols) * CELL + CELL / 2},${Math.floor(c / grid.cols) * CELL + CELL / 2}`).join(' '));

  function restart() {
    stop();
    search = startSearch(grid, algo);
    version++;
  }

  function pick(a: Algo) {
    algo = a;
    restart();
    sfx.pop();
    const name = ALGOS.find((x) => x.id === a)!.name;
    message = {
      mood: 'talk',
      text:
        a === 'bfs'
          ? `${name}: explores every cell 1 step away, then 2 steps, then 3… like a ripple.`
          : a === 'dfs'
            ? `${name}: dives down one corridor as far as it can, and only backs up at a dead end.`
            : `${name}: explores the cell that looks closest to the goal (steps so far + a straight-line guess).`,
    };
  }

  function advance(k: number) {
    for (let i = 0; i < k && (search.status === 'ready' || search.status === 'running'); i++) stepSearch(grid, search);
    version++;
    if (search.status === 'found' || search.status === 'nopath') finish();
  }

  function finish() {
    stop();
    const s = search;
    const name = ALGOS.find((x) => x.id === s.algo)!.short;
    if (s.status === 'found') {
      results = { ...results, [s.algo]: { explored: s.explored.size, path: pathLength(s), found: true } };
      sfx.chime();
      message = { mood: 'cheer', text: `${name} reached the goal after exploring ${s.explored.size} cells. Its path is ${pathLength(s)} steps long.` };
    } else {
      results = { ...results, [s.algo]: { explored: s.explored.size, path: 0, found: false } };
      noPath = 1;
      sfx.soft();
      message = { mood: 'think', text: `${name} explored all ${s.explored.size} cells it could reach: there is no way through, and search can prove it. Open a gap or reset the maze to compare paths.` };
    }
    report();
  }

  let best: Record<string, number> | null = null;
  function report() {
    if (!best && !required.every((a) => results[a]?.found)) return;
    const r = (a: Algo) => results[a] ?? { explored: 0, path: 0 };
    const m: Record<string, number> = {
      bfsExplored: r('bfs').explored,
      bfsPath: r('bfs').path,
      dfsExplored: r('dfs').explored,
      dfsPath: r('dfs').path,
      astarExplored: r('astar').explored,
      astarPath: r('astar').path,
      wallsEdited,
      noPath,
    };
    if (!best) {
      best = m;
      sfx.fanfare();
      oncomplete(m);
      return;
    }
    // Later runs only report again when they add something new.
    if (m.noPath > best.noPath || m.wallsEdited > best.wallsEdited || (m.astarExplored && !best.astarExplored)) {
      best = { ...best, ...m };
      oncomplete(best);
    }
  }

  let raf = 0;
  let last = 0;
  let carry = 0;
  function loop(t: number) {
    if (!playing) return;
    const dt = last ? Math.min(100, t - last) : 16;
    last = t;
    carry += (SPEEDS[speed] * dt) / 16.7;
    const k = Math.floor(carry);
    carry -= k;
    if (k > 0) advance(k);
    if (playing) raf = requestAnimationFrame(loop);
  }

  function play() {
    if (playing) return stop();
    if (search.status === 'found' || search.status === 'nopath') restart();
    sfx.pop();
    if (reducedMotion()) return advance(Infinity);
    playing = true;
    last = 0;
    carry = 0;
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    playing = false;
    cancelAnimationFrame(raf);
  }

  function step() {
    stop();
    if (search.status === 'found' || search.status === 'nopath') restart();
    sfx.pop();
    advance(1);
  }

  function toEnd() {
    stop();
    if (search.status === 'found' || search.status === 'nopath') restart();
    advance(Infinity);
  }

  // ---- editing walls
  let painting: boolean | null = null;
  function setWall(i: number, wall: boolean) {
    if (i === grid.start || i === grid.goal || grid.walls[i] === wall) return;
    grid = toggleWall(grid, i);
    wallsEdited += 1;
    if (Object.keys(results).length) {
      results = {};
      message = { mood: 'talk', text: 'The maze changed, so earlier results were cleared. Run the searches again to compare.' };
    }
    restart();
  }
  function cellAt(e: PointerEvent) {
    const el = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-i]');
    return el ? Number(el.dataset.i) : -1;
  }
  function down(e: PointerEvent) {
    if (!editing) return;
    const i = cellAt(e);
    if (i < 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    painting = !grid.walls[i];
    cursor = i;
    setWall(i, painting);
    sfx.pop();
  }
  function move(e: PointerEvent) {
    if (painting === null) return;
    const i = cellAt(e);
    if (i >= 0) setWall(i, painting);
  }
  function key(e: KeyboardEvent) {
    if (!editing) return;
    const { cols, rows } = grid;
    const r = Math.floor(cursor / cols);
    const c = cursor % cols;
    const moves: Record<string, number> = {
      ArrowUp: r > 0 ? cursor - cols : cursor,
      ArrowDown: r < rows - 1 ? cursor + cols : cursor,
      ArrowLeft: c > 0 ? cursor - 1 : cursor,
      ArrowRight: c < cols - 1 ? cursor + 1 : cursor,
    };
    if (e.key in moves) {
      e.preventDefault();
      e.stopPropagation();
      cursor = moves[e.key];
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      setWall(cursor, !grid.walls[cursor]);
      sfx.pop();
    }
  }
  function resetMaze() {
    grid = original;
    results = {};
    restart();
    sfx.soft();
    message = { mood: 'talk', text: 'The maze is back to how it started.' };
  }

  onDestroy(stop);

  const done = $derived(view.status === 'found' || view.status === 'nopath');
  const statusText = $derived(
    { ready: 'Ready', running: playing ? 'Searching…' : 'Paused', found: 'Goal found', nopath: 'No path' }[view.status],
  );
</script>

<div class="pf" data-status={view.status} data-algo={algo}>
  <div class="left" style="width: {grid.cols * CELL + 30}px">
    <div class="card board">
      <Fit>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div
          class={['maze', { editing }]}
          style="--cols: {grid.cols}; --cell: {CELL}px"
          role="application"
          aria-label={editing ? 'Maze editor. Arrow keys move the cursor; Space adds or removes a wall.' : `Maze. ${view.explored} cells explored, ${view.frontier.size} on the frontier.`}
          tabindex={editing ? 0 : -1}
          onpointerdown={down}
          onpointermove={move}
          onpointerup={() => (painting = null)}
          onpointercancel={() => (painting = null)}
          onkeydown={key}
        >
          {#each cells as k, i (i)}
            <div class={['cell', k, { cursor: editing && i === cursor }]} data-i={i}>
              {#if i === grid.start}<span class="mark start">S</span>{:else if i === grid.goal}<span class="mark goal">G</span>{/if}
            </div>
          {/each}
          {#if view.pathCells.length > 1}
            <svg class="route" viewBox="0 0 {grid.cols * CELL} {grid.rows * CELL}" aria-hidden="true">
              <polyline points={pathPoints} />
            </svg>
          {/if}
        </div>
      </Fit>
      <ul class="legend" aria-label="Key">
        <li><span class="sw explored"></span>Explored</li>
        <li><span class="sw frontier"></span>Frontier (found, not yet explored)</li>
        <li><span class="sw path"></span>Path</li>
        <li><span class="sw wall"></span>Wall</li>
      </ul>
    </div>
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>

  <div class="card side">
    <p class="eyebrow">Search</p>
    <div class="algos" role="radiogroup" aria-label="Search algorithm">
      {#each algos as a (a.id)}
        <button class={['algo', { on: algo === a.id }]} data-algo={a.id} role="radio" aria-checked={algo === a.id} onclick={() => pick(a.id)}>{a.name}</button>
      {/each}
    </div>

    <div class="controls">
      <button class="ctl step-btn" onclick={step}>Step</button>
      <button class="ctl play-btn" onclick={play} aria-pressed={playing}>{playing ? 'Pause' : 'Play'}</button>
      <button class="ctl end-btn" onclick={toEnd}>Run to end</button>
      <button class="ctl ghost" onclick={restart} disabled={view.status === 'ready'}>Clear</button>
    </div>
    <label class="speed">
      <span>Speed</span>
      <input type="range" min="0" max={SPEEDS.length - 1} step="1" bind:value={speed} aria-valuetext="{SPEEDS[speed]} cells per frame" />
    </label>

    <dl class="stats">
      <div><dt>Explored</dt><dd class="mono">{view.explored}</dd></div>
      <div><dt>Frontier</dt><dd class="mono">{view.frontier.size}</dd></div>
      <div><dt>Path length</dt><dd class="mono">{view.status === 'found' ? view.pathLen : '—'}</dd></div>
      <div><dt>Status</dt><dd class={['status', { done }]}>{statusText}</dd></div>
    </dl>

    <table class="compare">
      <caption class="eyebrow">Compare on this maze</caption>
      <thead><tr><th scope="col">Search</th><th scope="col">Explored</th><th scope="col">Path</th></tr></thead>
      <tbody>
        {#each algos as a (a.id)}
          <tr class={{ need: required.includes(a.id) && !results[a.id]?.found }}>
            <th scope="row">{a.short}</th>
            <td class="mono">{results[a.id] ? results[a.id]!.explored : '—'}</td>
            <td class="mono">{results[a.id] ? (results[a.id]!.found ? results[a.id]!.path : 'none') : '—'}</td>
          </tr>
        {/each}
      </tbody>
    </table>

    <div class="edit-row">
      <button class={['ctl', 'edit-btn', { on: editing }]} aria-pressed={editing} onclick={() => (editing = !editing)}>{editing ? 'Done editing' : 'Edit walls'}</button>
      <button class="ctl ghost" onclick={resetMaze}>Reset maze</button>
    </div>
  </div>
</div>

<style>
  .pf {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .left {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .board {
    padding: 12px;
  }
  .maze {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--cell));
    grid-auto-rows: var(--cell);
    border-radius: 8px;
    overflow: hidden;
    border: var(--w-line) solid var(--edge);
    touch-action: none;
    user-select: none;
  }
  .maze.editing {
    cursor: crosshair;
    border-color: var(--primary);
  }
  .maze:focus-visible {
    outline: 3px solid var(--primary);
    outline-offset: 2px;
  }
  .cell {
    position: relative;
    display: grid;
    place-items: center;
    background: var(--surface);
    box-shadow: inset 0 0 0 0.5px color-mix(in srgb, var(--line) 70%, transparent);
  }
  .cell.wall,
  .sw.wall {
    background: color-mix(in srgb, var(--ink) 72%, var(--surface));
  }
  :global([data-theme='dark']) .cell.wall,
  :global([data-theme='dark']) .sw.wall {
    background: color-mix(in srgb, var(--ink-soft) 40%, var(--bg));
  }
  .cell.explored {
    background: color-mix(in srgb, var(--sky) 38%, var(--surface));
  }
  .cell.frontier {
    background: color-mix(in srgb, var(--sun) 70%, var(--surface));
  }
  .cell.current {
    background: var(--coral);
  }
  .cell.path {
    background: color-mix(in srgb, var(--mint) 45%, var(--surface));
  }
  .cell.cursor {
    outline: 3px solid var(--primary);
    outline-offset: -3px;
    z-index: 1;
  }
  .mark {
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: 14px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    z-index: 2;
  }
  .mark.start {
    background: var(--mint);
    color: var(--mint-ink);
  }
  .mark.goal {
    background: var(--coral);
    color: #0b0f1f;
  }
  .route {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .route polyline {
    fill: none;
    stroke: var(--mint-ink);
    stroke-width: 3;
    stroke-linejoin: round;
    stroke-linecap: round;
    opacity: 0.7;
  }
  :global([data-theme='dark']) .route polyline {
    stroke: var(--mint);
  }
  .legend {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .sw {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .sw.explored {
    background: color-mix(in srgb, var(--sky) 38%, var(--surface));
  }
  .sw.frontier {
    background: color-mix(in srgb, var(--sun) 70%, var(--surface));
  }
  .sw.path {
    background: color-mix(in srgb, var(--mint) 45%, var(--surface));
  }
  .side {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .eyebrow {
    margin: 0;
  }
  .algos,
  .controls,
  .edit-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .algo,
  .ctl {
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .algo {
    flex: 1 1 auto;
  }
  .algo.on,
  .ctl.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .ctl.play-btn {
    min-width: 72px;
    font-weight: 700;
  }
  .ctl.ghost {
    background: transparent;
    color: var(--ink-soft);
  }
  .ctl:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .speed {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 10px;
    font-size: var(--fs-small);
  }
  .speed input {
    accent-color: var(--primary);
    height: 28px;
  }
  .stats {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
  }
  .stats div {
    background: var(--surface-2);
    border-radius: var(--radius-sm);
    padding: 4px 8px;
  }
  .stats dt {
    font-size: 11px;
    color: var(--ink-soft);
  }
  .stats dd {
    margin: 0;
    font-size: var(--fs-body);
    font-weight: 700;
  }
  .stats dd.status {
    font-size: var(--fs-tiny);
    font-weight: 600;
    padding-top: 4px;
  }
  .stats dd.status.done {
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .stats dd.status.done {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .compare {
    border-collapse: collapse;
    font-size: var(--fs-small);
  }
  .compare caption {
    text-align: left;
    padding-bottom: 4px;
  }
  .compare th,
  .compare td {
    text-align: left;
    padding: 3px 8px;
    border-bottom: 2px solid var(--edge-soft);
  }
  .compare thead th {
    font-size: 11px;
    color: var(--ink-soft);
    font-weight: 600;
  }
  .compare tr.need th::after {
    content: ' ←';
    color: var(--ink-soft);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 14px 6px 6px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .say-text {
    margin: 0;
    font-size: var(--fs-small);
    animation: fade-up var(--dur) var(--ease-out) both;
  }

  /* iPad held upright: the maze above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .pf {
      grid-template-columns: minmax(0, 1fr);
    }
    .pf > :first-child {
      justify-self: center;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .left {
      width: auto !important;
    }
  }
</style>
