<!--
  Lab 2: the same maze searched breadth-first and depth-first, square by square, with the
  order each square was explored written on it. Both searches really run.
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const MAP = ['.........', '.##.#.##.', '...S.....', '.#.##.#.G', '.........'];
  const COLS = MAP[0].length;
  const at = (ch: string) => MAP.join('').indexOf(ch);
  const [START, GOAL] = [at('S'), at('G')];

  function search(ripple: boolean) {
    const from = new Map<number, number>([[START, -1]]);
    const frontier = [START];
    const order: number[] = [];
    while (frontier.length) {
      const now = ripple ? frontier.shift()! : frontier.pop()!;
      order.push(now);
      if (now === GOAL) break;
      const [r, c] = [Math.floor(now / COLS), now % COLS];
      for (const [dr, dc] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        const [y, x] = [r + dr, c + dc];
        const n = y * COLS + x;
        if (y < 0 || x < 0 || y >= MAP.length || x >= COLS || MAP[y][x] === '#' || from.has(n)) continue;
        from.set(n, now);
        frontier.push(n);
      }
    }
    const path: number[] = [];
    for (let n = GOAL; n !== -1; n = from.get(n)!) path.push(n);
    return { order, path: new Set(path), steps: path.length - 1 };
  }
  const RESULTS = { ripple: search(true), dive: search(false) };

  let mode = $state<'ripple' | 'dive'>('ripple');
  let shown = $state(1);
  let timer: ReturnType<typeof setInterval> | undefined;
  onDestroy(() => clearInterval(timer));

  const run = $derived(RESULTS[mode]);
  const done = $derived(shown >= run.order.length);
  const place = $derived(new Map(run.order.slice(0, shown).map((n, i) => [n, i + 1])));
  const note = $derived(
    done
      ? `${mode === 'ripple' ? 'Breadth-first' : 'Depth-first'}: explored ${run.order.length} squares and found a path ${run.steps} steps long.`
      : shown > 1
        ? mode === 'ripple' ? 'Spreading out evenly, nearest squares first…' : 'Diving down one corridor at a time…'
        : 'The numbers show the order the squares are explored in.',
  );

  function play(m: 'ripple' | 'dive') {
    clearInterval(timer);
    mode = m;
    if (document.documentElement.dataset.motion === 'reduced') return void (shown = RESULTS[m].order.length);
    shown = 1;
    timer = setInterval(() => {
      shown++;
      if (shown >= RESULTS[m].order.length) clearInterval(timer);
    }, 170);
  }
</script>

<Figure {tier} {color} {note} label="Breadth-first and depth-first search in a small maze">
  <svg viewBox="0 0 {COLS * 42} {MAP.length * 42}" role="img" aria-label={note}>
    {#each MAP.join('') as ch, n}
      {const x = (n % COLS) * 42}
      {const y = Math.floor(n / COLS) * 42}
      <rect x={x + 2} y={y + 2} width="38" height="38" rx="5" class={['sq', { wall: ch === '#', seen: place.has(n), path: done && run.path.has(n) }]} />
      {#if n === GOAL}<text x={x + 21} y={y + 28} class="mid flag">⭐</text>
      {:else if place.has(n)}<text x={x + 21} y={y + 26} class={['t mono mid strong', { on: done && run.path.has(n) }]}>{place.get(n)}</text>{/if}
    {/each}
  </svg>
  {#snippet controls()}
    <button type="button" aria-pressed={mode === 'ripple' && shown > 1} onclick={() => play('ripple')}>Ripple (breadth-first)</button>
    <button type="button" aria-pressed={mode === 'dive' && shown > 1} onclick={() => play('dive')}>Dive (depth-first)</button>
  {/snippet}
</Figure>

<style>
  .sq {
    fill: var(--surface-2);
    transition: fill var(--dur);
  }
  .sq.wall {
    fill: var(--ink-soft);
  }
  .sq.seen {
    fill: color-mix(in srgb, var(--sky) 38%, var(--surface));
  }
  .sq.path {
    fill: #ffd02e;
  }
  text.t.on {
    fill: #1b1838;
  }
  .flag {
    font-size: 22px;
    font-family: var(--font-emoji);
  }
</style>
