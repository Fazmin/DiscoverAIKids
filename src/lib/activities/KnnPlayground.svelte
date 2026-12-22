<!--
  k-nearest neighbours, hands on. Drag the "?" animal around, change k, add your own
  examples, and (in testing mode) compare training and test accuracy to see overfitting.

  props: { mode: 'explore' | 'testing' }
  metrics: { kTried, added, bestK }
-->
<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import { accuracy, makePets, predict, trainAccuracy, type Pt } from '$lib/sims/knn';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, oncomplete }: ActivityProps = $props();
  // svelte-ignore state_referenced_locally
  const testing = props.mode === 'testing';

  const data = makePets();
  const KS = [1, 3, 5, 7, 9, 15];
  const W = 520;
  const H = 400;
  const pad = 26;
  const COLS = 52;
  const ROWS = 40;

  let points = $state<Pt[]>(data.train.map((p) => ({ ...p })));
  let k = $state(3);
  let q = $state({ x: 0.5, y: 0.5 });
  let tool = $state<'move' | 0 | 1>('move');
  let showMap = $state(true);
  let tried = $state(new Set<number>([3]));
  let moved = $state(false);
  let added = $state(0);
  let dragging = false;
  let done = false;
  let svg: SVGSVGElement | undefined = $state();

  const sx = (v: number) => pad + v * (W - 2 * pad);
  const sy = (v: number) => H - pad - v * (H - 2 * pad);

  const pred = $derived(predict(points, q, k));
  const cells = $derived.by(() => {
    if (!showMap) return [];
    const out: { x: number; y: number; c: 0 | 1 }[] = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const p = { x: (c + 0.5) / COLS, y: (r + 0.5) / ROWS };
        out.push({ ...p, c: predict(points, p, k).c });
      }
    return out;
  });
  const scores = $derived(
    KS.map((kk) => ({ k: kk, train: trainAccuracy(points, kk), test: accuracy(points, data.test, kk) })),
  );
  const best = $derived(scores.reduce((a, b) => (b.test > a.test ? b : a)));

  function toData(e: PointerEvent) {
    const r = svg!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    return { x: Math.min(1, Math.max(0, (x - pad) / (W - 2 * pad))), y: Math.min(1, Math.max(0, (H - pad - y) / (H - 2 * pad))) };
  }

  function check() {
    if (done) return;
    const ok = testing ? tried.size >= 3 : tried.size >= 2 && moved;
    if (ok) {
      done = true;
      oncomplete({ kTried: tried.size, added, bestK: best.k });
    }
  }

  function down(e: PointerEvent) {
    const p = toData(e);
    if (tool === 'move') {
      dragging = true;
      svg!.setPointerCapture(e.pointerId);
      q = p;
      moved = true;
    } else {
      points = [...points, { ...p, c: tool }];
      added += 1;
      sfx.pop();
    }
    check();
  }

  function move(e: PointerEvent) {
    if (dragging) q = toData(e);
  }

  function setK(v: number) {
    k = v;
    tried = new Set([...tried, v]);
    sfx.pop();
    check();
  }

  function reset() {
    points = data.train.map((p) => ({ ...p }));
    added = 0;
    q = { x: 0.5, y: 0.5 };
  }

  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const name = (c: 0 | 1) => (c === 0 ? 'cat' : 'dog');
</script>

<div class="knn">
  <div class="plot card">
    <svg
      bind:this={svg}
      viewBox="0 0 {W} {H}"
      role="application"
      aria-label="Scatter plot of cats and dogs by size and ear pointiness. Drag the question mark."
      onpointerdown={down}
      onpointermove={move}
      onpointerup={() => (dragging = false)}
      class={[{ adding: tool !== 'move' }]}
    >
      <rect x={pad} y={pad} width={W - 2 * pad} height={H - 2 * pad} rx="10" class="bg" />
      {#each cells as c}
        <rect x={sx(c.x - 0.5 / COLS)} y={sy(c.y + 0.5 / ROWS)} width={(W - 2 * pad) / COLS + 0.5} height={(H - 2 * pad) / ROWS + 0.5} class="cell c{c.c}" />
      {/each}
      {#if testing}
        {#each data.test as t}
          <circle cx={sx(t.x)} cy={sy(t.y)} r="6" class="test c{t.c}" />
        {/each}
      {/if}
      {#each pred.idx as i}
        <line x1={sx(q.x)} y1={sy(q.y)} x2={sx(points[i].x)} y2={sy(points[i].y)} class="link" />
      {/each}
      {#each points as p, i}
        <circle cx={sx(p.x)} cy={sy(p.y)} r={pred.idx.includes(i) ? 8.5 : 6.5} class="pt c{p.c}" />
      {/each}
      <g transform="translate({sx(q.x)} {sy(q.y)})" class="query">
        <circle r="15" class="q c{pred.c}" />
        <text y="6" text-anchor="middle">?</text>
      </g>
      <text x={W / 2} y={H - 6} text-anchor="middle" class="axis">size →</text>
      <text x="12" y={H / 2} text-anchor="middle" class="axis" transform="rotate(-90 12 {H / 2})">ear pointiness →</text>
    </svg>
  </div>

  <div class="side">
    <div class="card panel">
      <p class="eyebrow">Prediction</p>
      <p class="verdict">The <b>?</b> is probably a <b class="c{pred.c}-text">{name(pred.c)}</b></p>
      <p class="votes">Votes from the {k} nearest: <b>{pred.votes[0]}</b> cat · <b>{pred.votes[1]}</b> dog</p>

      <p class="eyebrow">Choose k</p>
      <div class="ks" role="radiogroup" aria-label="Number of neighbours">
        {#each KS as kk}
          <button class={['k', { on: k === kk }]} role="radio" aria-checked={k === kk} onclick={() => setK(kk)}>{kk}</button>
        {/each}
      </div>

      {#if !testing}
        <p class="eyebrow">Tool</p>
        <div class="tools">
          <button class={['tool', { on: tool === 'move' }]} onclick={() => (tool = 'move')}>Move ?</button>
          <button class={['tool', { on: tool === 0 }]} onclick={() => (tool = 0)}><span class="sw c0"></span> Add cat</button>
          <button class={['tool', { on: tool === 1 }]} onclick={() => (tool = 1)}><span class="sw c1"></span> Add dog</button>
        </div>
      {/if}
      <label class="toggle-row"><input type="checkbox" bind:checked={showMap} /> Show the decision map</label>
      <Button variant="ghost" size="sm" onclick={reset}>Reset examples</Button>
    </div>

    {#if testing}
      <div class="card panel">
        <p class="eyebrow">Scores for each k (tried ones in colour)</p>
        <div class="scores">
          {#each scores as s}
            <div class={['srow', { dim: !tried.has(s.k), cur: s.k === k }]}>
              <span class="mono kk">k={s.k}</span>
              <span class="bars">
                <span class="bar train" style="width: {s.train * 100}%"><span>train {pct(s.train)}</span></span>
                <span class="bar test" style="width: {s.test * 100}%"><span>test {pct(s.test)}</span></span>
              </span>
            </div>
          {/each}
        </div>
        <p class="note">Hollow circles are test animals the model never trained on.</p>
      </div>
    {/if}
  </div>
</div>

<style>
  .knn {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    gap: 18px;
    align-items: start;
  }
  .plot {
    padding: 10px;
  }
  svg {
    width: 100%;
    height: auto;
    display: block;
    touch-action: none;
    cursor: grab;
  }
  svg.adding {
    cursor: crosshair;
  }
  .bg {
    fill: var(--surface-2);
  }
  .cell.c0 {
    fill: color-mix(in srgb, var(--coral) 16%, transparent);
  }
  .cell.c1 {
    fill: color-mix(in srgb, var(--sky) 18%, transparent);
  }
  .pt {
    stroke: var(--surface);
    stroke-width: 2;
  }
  .pt.c0,
  .q.c0 {
    fill: var(--coral);
  }
  .pt.c1,
  .q.c1 {
    fill: var(--sky);
  }
  .test {
    fill: none;
    stroke-width: 2.5;
  }
  .test.c0 {
    stroke: var(--coral);
  }
  .test.c1 {
    stroke: var(--sky);
  }
  .link {
    stroke: var(--ink);
    stroke-width: 1.6;
    stroke-dasharray: 4 4;
    opacity: 0.55;
  }
  .q {
    stroke: var(--ink);
    stroke-width: 3;
  }
  .query text {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 17px;
    fill: #0b0f1f;
  }
  .axis {
    fill: var(--ink-soft);
    font-size: 13px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .panel {
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .panel .eyebrow {
    margin: 6px 0 0;
  }
  .verdict {
    margin: 0;
    font-size: var(--fs-h3);
    font-family: var(--font-display);
  }
  .c0-text {
    color: color-mix(in srgb, var(--coral) var(--text-keep), var(--text-mix));
  }
  .c1-text {
    color: color-mix(in srgb, var(--sky) var(--text-keep), var(--text-mix));
  }
  .votes {
    margin: 0;
    color: var(--ink-soft);
  }
  .ks,
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .k,
  .tool {
    min-width: 46px;
    min-height: 40px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .k.on,
  .tool.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .sw {
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .sw.c0 {
    background: var(--coral);
  }
  .sw.c1 {
    background: var(--sky);
  }
  .toggle-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-small);
    margin-top: 4px;
  }
  .toggle-row input {
    width: 20px;
    height: 20px;
    accent-color: var(--primary);
  }
  .scores {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .srow {
    display: grid;
    grid-template-columns: 52px 1fr;
    align-items: center;
    gap: 8px;
  }
  .srow.dim {
    opacity: 0.35;
  }
  .srow.cur .kk {
    font-weight: 700;
    color: var(--primary);
  }
  .kk {
    font-size: var(--fs-tiny);
  }
  .bars {
    display: grid;
    gap: 3px;
  }
  .bar {
    display: block;
    height: 16px;
    border-radius: 6px;
    min-width: 70px;
    font-size: 11px;
    line-height: 16px;
    padding-left: 6px;
    color: #0b0f1f;
    font-weight: 700;
    white-space: nowrap;
  }
  .bar.train {
    background: color-mix(in srgb, var(--ink-faint) 45%, var(--surface));
  }
  .bar.test {
    background: var(--mint);
  }
  .note {
    margin: 4px 0 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
</style>
