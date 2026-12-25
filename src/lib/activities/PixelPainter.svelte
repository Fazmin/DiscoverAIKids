<!--
  Pixel Painter: paint an 8 × 8 grid with a few colours. Beside it, a matching grid of
  numbers updates as you paint, so the child sees that a picture is numbers. The goal
  is to copy a target picture, or (with no target) to paint at least `goal` squares.
  Tap a square to paint it, or hold and drag; colour 0 (white) rubs out.

  props: {
    target?: string[],     // 8 rows of colour numbers, e.g. "01100110" (see PAINT in $lib/sims/pixels)
    goal?: number,         // free painting: squares to paint (default 10)
    colors?: number[]      // which colour numbers to offer (default all)
  }
  metrics: { painted, matched }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import { compare, countPainted, inkFor, PAINT, parseTarget } from '$lib/sims/pixels';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  const SIZE = 8;

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const target: number[][] | null = Array.isArray(props.target) ? parseTarget(props.target, SIZE) : null;
  // svelte-ignore state_referenced_locally
  const goal: number = props.goal ?? 10;
  // svelte-ignore state_referenced_locally
  const offered: number[] = (Array.isArray(props.colors) ? props.colors : PAINT.map((_, i) => i)).filter((c: number) => PAINT[c]);
  if (!offered.includes(0)) offered.unshift(0);

  let grid = $state<number[][]>(Array.from({ length: SIZE }, () => Array(SIZE).fill(0)));
  let brush = $state(offered.find((c) => c !== 0) ?? 0);
  let last = $state<[number, number] | null>(null);
  let painting = false;
  let done = $state(false);

  const score = $derived(target ? compare(target, grid) : null);
  const painted = $derived(countPainted(grid));

  let message = $state({ mood: 'talk', text: target ? 'Copy the picture! Watch the numbers as you paint.' : 'Paint anything you like! Watch the numbers change.' });

  function paint(x: number, y: number) {
    if (grid[y][x] === brush) return;
    grid[y][x] = brush;
    last = [x, y];
    sfx.pop();
    check();
  }

  function check() {
    if (done) return;
    if (target && score) {
      if (score.done) {
        done = true;
        sfx.fanfare();
        message = { mood: 'cheer', text: 'It matches! You made a picture out of numbers.' };
        oncomplete({ painted: countPainted(grid), matched: 1 });
      } else if (score.wrong > 0) {
        message = { mood: 'think', text: 'One square is not in the picture. Paint it 0 (white) to rub it out.' };
      } else {
        message = { mood: 'talk', text: `${PAINT[brush].name[0].toUpperCase() + PAINT[brush].name.slice(1)} is number ${brush} to the computer.` };
      }
    } else if (painted >= goal) {
      done = true;
      sfx.fanfare();
      message = { mood: 'cheer', text: 'Look at all those numbers! That is your picture to a computer.' };
      oncomplete({ painted, matched: 0 });
    } else {
      message = { mood: 'talk', text: `${PAINT[brush].name[0].toUpperCase() + PAINT[brush].name.slice(1)} is number ${brush}. Paint ${goal - painted} more!` };
    }
  }

  function pick(c: number) {
    brush = c;
    sfx.pop();
    message = { mood: 'talk', text: c === 0 ? 'White is 0. Use it to rub out a square.' : `Now painting ${PAINT[c].name}: number ${c}.` };
  }

  function cellAt(e: PointerEvent): [number, number] | null {
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    if (!el || el.dataset.x === undefined) return null;
    return [Number(el.dataset.x), Number(el.dataset.y)];
  }

  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    painting = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const c = cellAt(e);
    if (c) paint(c[0], c[1]);
  }

  function move(e: PointerEvent) {
    if (!painting) return;
    const c = cellAt(e);
    if (c) paint(c[0], c[1]);
  }

  function up() {
    painting = false;
  }

  const isLast = (x: number, y: number) => !!last && last[0] === x && last[1] === y;
</script>

<div class="painter tier-{tier}" data-done={done ? 'yes' : 'no'}>
  <div class="canvas-card card">
    <p class="eyebrow">Your picture</p>
    <Fit>
      <div class="canvas" role="group" aria-label="Painting grid" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
        {#each grid as row, y}
          {#each row as v, x}
            <button
              class={['px', { last: isLast(x, y) }]}
              data-x={x}
              data-y={y}
              style="background: {PAINT[v].color}"
              aria-label="Row {y + 1}, square {x + 1}: {PAINT[v].name}, number {v}"
              onclick={() => paint(x, y)}
            ></button>
          {/each}
        {/each}
      </div>
    </Fit>
  </div>

  <div class="numbers-card card">
    <p class="eyebrow">What the computer sees</p>
    <div class="nums" aria-hidden="true">
      {#each grid as row, y}
        {#each row as v, x}
          <span class={['n', { zero: v === 0, last: isLast(x, y) }]}>
            {#key v}<span class="digit">{v}</span>{/key}
          </span>
        {/each}
      {/each}
    </div>
  </div>

  <div class="side">
    {#if target}
      <div class="target card">
        <p class="eyebrow">Copy this</p>
        <div class="mini" role="img" aria-label="The picture to copy">
          {#each target as row}
            {#each row as v}
              <span style="background: {PAINT[v].color}"></span>
            {/each}
          {/each}
        </div>
        {#if score}
          <p class="progress"><b>{score.right}</b> of {score.total} squares{score.wrong ? ` · ${score.wrong} to rub out` : ''}</p>
        {/if}
      </div>
    {:else}
      <p class="progress free"><b>{painted}</b> of {goal} squares painted</p>
    {/if}

    <div class="palette" role="group" aria-label="Colours">
      {#each offered as c}
        <button class={['swatch', { on: brush === c }]} data-n={c} style="background: {PAINT[c].color}; color: {inkFor(PAINT[c].color)}" aria-pressed={brush === c} aria-label="{PAINT[c].name}, number {c}" onclick={() => pick(c)}>
          {c}
        </button>
      {/each}
    </div>

    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 64 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>
</div>

<style>
  .painter {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .card {
    padding: 12px 14px 14px;
  }
  .eyebrow {
    margin: 0 0 8px;
  }
  .canvas {
    display: grid;
    grid-template-columns: repeat(8, 54px);
    grid-auto-rows: 54px;
    border: var(--w-line) solid var(--edge);
    border-radius: 10px;
    overflow: hidden;
    touch-action: none;
    user-select: none;
  }
  .px {
    padding: 0;
    border: 0;
    box-shadow: inset 0 0 0 1px rgb(30 34 69 / 0.14);
    cursor: crosshair;
  }
  .px:hover {
    box-shadow: inset 0 0 0 3px var(--primary);
  }
  .px.last {
    box-shadow: inset 0 0 0 3px var(--sun);
  }
  .nums {
    display: grid;
    grid-template-columns: repeat(8, 30px);
    grid-auto-rows: 54px;
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: var(--fs-small);
  }
  .n {
    display: grid;
    place-items: center;
    border-radius: 6px;
    color: var(--ink);
  }
  .n.zero {
    color: var(--ink-faint);
    font-weight: 400;
  }
  .n.last {
    background: var(--sun-soft);
  }
  .digit {
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
  .mini {
    display: grid;
    grid-template-columns: repeat(8, 15px);
    grid-auto-rows: 15px;
    width: max-content;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 6px;
    overflow: hidden;
  }
  .mini span {
    box-shadow: inset 0 0 0 0.5px rgb(30 34 69 / 0.12);
  }
  .progress {
    margin: 8px 0 0;
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .progress b {
    color: var(--ink);
    font-size: var(--fs-body);
  }
  .free {
    margin: 0;
  }
  .palette {
    display: grid;
    grid-template-columns: repeat(3, 64px);
    gap: 10px;
  }
  .swatch {
    width: 64px;
    height: 64px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-sm);
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: var(--fs-body);
    cursor: pointer;
    transition: transform var(--dur-fast) var(--ease-spring);
  }
  .swatch.on {
    border-color: var(--primary);
    box-shadow: 0 0 0 4px var(--primary-soft);
    transform: scale(1.08);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--fs-small);
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* iPad held upright: the grid and its numbers side by side, the paints below. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .painter {
      grid-template-columns: auto auto;
      justify-content: center;
    }
    .side {
      grid-column: 1 / -1;
    }
    /* Squares are found with elementFromPoint, so their size can change freely. */
    .canvas {
      grid-template-columns: repeat(8, 48px);
      grid-auto-rows: 48px;
    }
    .nums {
      grid-auto-rows: 48px;
    }
  }
</style>
