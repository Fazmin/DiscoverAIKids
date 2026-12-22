<!--
  Train a small neural network (2 inputs → hidden tanh neurons → 1 output) on 2-D
  data with plain gradient descent. Play / pause / step; watch the decision map bend,
  each hidden neuron's own soft line, the loss curve fall and the accuracy climb.
  Training runs a few epochs per animation frame, so the page stays responsive.

  props: {
    datasets?: ('blobs' | 'xor' | 'circle')[]   // offered, default all three
    hidden?: number[]                           // hidden-layer sizes to choose from, default [6]
    start?: { dataset?, hidden? }               // first selection
    solve?: number                              // datasets to train to ≥ 95%, default 2
    sizes?: number                              // different hidden sizes to train, default 1
  }
  metrics: { solved, sizesTried, bestAccuracy (%), epochs, mults }
-->
<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import { DATASETS, LEARNING_RATES, accuracy, forward, initNet, loss, makeDataset, trainEpoch, type DatasetId, type Net } from '$lib/sims/mlp';
  import { sfx } from '$lib/sound';
  import { reducedMotion } from './parts/motion';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const offered: DatasetId[] = props.datasets ?? ['blobs', 'xor', 'circle'];
  // svelte-ignore state_referenced_locally
  const sizes: number[] = props.hidden ?? [6];
  // svelte-ignore state_referenced_locally
  const need = { solve: props.solve ?? 2, sizes: props.sizes ?? 1 };
  // svelte-ignore state_referenced_locally
  const first = { dataset: (props.start?.dataset ?? offered[0]) as DatasetId, hidden: (props.start?.hidden ?? sizes[sizes.length - 1]) as number };

  const SPEEDS = [
    { name: 'Slow', epf: 0.5 },
    { name: 'Normal', epf: 2 },
    { name: 'Fast', epf: 10 },
  ];
  const MAX_EPOCHS = 3000;
  const TARGET = 0.95;
  const MAP = 300;
  const RES = 60;
  const MINI = 30;

  let dataset = $state<DatasetId>(first.dataset);
  let hidden = $state(first.hidden);
  let lr = $state<number>(LEARNING_RATES[1]);
  let speed = $state(1);
  let playing = $state(false);
  let tick = $state(0);
  let solvedSet = $state(new Set<DatasetId>());
  let sizesTried = $state(new Set<number>());
  let message = $state({ mood: 'talk', text: 'Press Play to train. Watch the coloured map bend to fit the dots.' });

  let data = makeDataset(first.dataset);
  let net: Net = initNet(first.hidden, 1);
  let history: number[] = [loss(net, data)];
  let totalEpochs = 0;
  let totalMults = 0;
  let bestAcc = 0;

  let mapCanvas: HTMLCanvasElement | undefined = $state();
  let miniCanvases: HTMLCanvasElement[] = $state([]);
  let root: HTMLDivElement | undefined = $state();

  const stats = $derived.by(() => {
    void tick;
    return { epoch: net.epochs, loss: history[history.length - 1], acc: accuracy(net, data), mults: totalMults };
  });

  // ---- drawing
  type RGB = [number, number, number];
  function colour(name: string): RGB {
    const v = root ? getComputedStyle(root).getPropertyValue(name).trim() : '';
    const m = /^#([0-9a-f]{6})$/i.exec(v);
    if (!m) return [128, 128, 128];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(' ')})`;

  function draw() {
    if (!mapCanvas) return;
    const ctx = mapCanvas.getContext('2d');
    if (!ctx) return;
    const surface = colour('--surface');
    const c0 = colour('--sky');
    const c1 = colour('--coral');
    const ink = colour('--ink');
    const img = ctx.createImageData(RES, RES);
    for (let r = 0; r < RES; r++)
      for (let c = 0; c < RES; c++) {
        const x = -1 + (2 * (c + 0.5)) / RES;
        const y = 1 - (2 * (r + 0.5)) / RES;
        const p = forward(net, x, y);
        const col = mix(surface, p >= 0.5 ? c1 : c0, 0.12 + 0.55 * Math.abs(p - 0.5) * 2);
        const k = (r * RES + c) * 4;
        img.data[k] = col[0];
        img.data[k + 1] = col[1];
        img.data[k + 2] = col[2];
        img.data[k + 3] = 255;
      }
    const off = new OffscreenCanvas(RES, RES);
    off.getContext('2d')!.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, MAP, MAP);
    for (const p of data) {
      const px = ((p.x + 1) / 2) * MAP;
      const py = ((1 - p.y) / 2) * MAP;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = css(ink);
      ctx.fillStyle = css(p.c ? c1 : c0);
      ctx.beginPath();
      if (p.c) ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      else ctx.rect(px - 4, py - 4, 8, 8);
      ctx.fill();
      ctx.stroke();
    }
    // Each hidden neuron's own response: a soft line across the input square.
    const a = new Float64Array(net.h);
    miniCanvases.forEach((cv, j) => {
      const g = cv?.getContext('2d');
      if (!g || j >= net.h) return;
      const im = g.createImageData(MINI, MINI);
      for (let r = 0; r < MINI; r++)
        for (let c = 0; c < MINI; c++) {
          forward(net, -1 + (2 * (c + 0.5)) / MINI, 1 - (2 * (r + 0.5)) / MINI, a);
          const v = a[j];
          const col = mix(surface, v >= 0 ? ink : c0, Math.abs(v) * 0.75);
          const k = (r * MINI + c) * 4;
          im.data[k] = col[0];
          im.data[k + 1] = col[1];
          im.data[k + 2] = col[2];
          im.data[k + 3] = 255;
        }
      g.putImageData(im, 0, 0);
    });
  }

  // ---- training
  let raf = 0;
  let carry = 0;

  function trainSome(k: number) {
    for (let i = 0; i < k && net.epochs < MAX_EPOCHS; i++) {
      const before = net.mults;
      trainEpoch(net, data, lr);
      totalMults += net.mults - before;
      totalEpochs += 1;
      history.push(loss(net, data));
    }
    tick++;
    check();
    draw();
    if (net.epochs >= MAX_EPOCHS) {
      pause();
      message = { mood: 'think', text: `Stopped after ${MAX_EPOCHS} epochs. ${stats.acc < TARGET ? 'This network may be too small for this shape. Try more hidden neurons.' : 'It has settled.'}` };
    }
  }

  function loop() {
    if (!playing) return;
    carry += SPEEDS[speed].epf;
    const k = Math.floor(carry);
    carry -= k;
    if (k > 0) trainSome(k);
    else draw();
    if (playing) raf = requestAnimationFrame(loop);
  }

  function play() {
    if (playing) return pause();
    sizesTried = new Set([...sizesTried, hidden]);
    sfx.pop();
    if (reducedMotion()) {
      // No animation: jump to the end state (trained to the target, or 600 more epochs).
      const stop = net.epochs + 600;
      while (net.epochs < Math.min(stop, MAX_EPOCHS) && accuracy(net, data) < TARGET) trainSome(10);
      return;
    }
    playing = true;
    carry = 0;
    raf = requestAnimationFrame(loop);
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(raf);
  }

  function step() {
    pause();
    sizesTried = new Set([...sizesTried, hidden]);
    sfx.pop();
    trainSome(1);
  }

  function rebuild() {
    pause();
    data = makeDataset(dataset);
    net = initNet(hidden, 1);
    history = [loss(net, data)];
    carry = 0;
    tick++;
    // Wait for the hidden-neuron canvases to match the new size.
    queueMicrotask(draw);
    setTimeout(draw, 0);
  }

  function pickDataset(d: DatasetId) {
    dataset = d;
    rebuild();
    sfx.pop();
    message = {
      mood: 'talk',
      text: d === 'xor' ? 'XOR corners: one neuron could never split these. Can a hidden layer?' : d === 'circle' ? 'A circle: the network has to wrap a boundary all the way around.' : 'Two blobs: a single straight line would do here.',
    };
  }

  function pickHidden(h: number) {
    hidden = h;
    rebuild();
    sfx.pop();
    message = { mood: 'talk', text: `${h} hidden neuron${h === 1 ? '' : 's'}. Each one adds a soft straight line the output can combine. Press Play.` };
  }

  function reset() {
    rebuild();
    sfx.soft();
    message = { mood: 'talk', text: 'New random starting weights (seeded). Press Play to train again.' };
  }

  // ---- goals
  let reported: Record<string, number> | null = null;
  function check() {
    const acc = accuracy(net, data);
    bestAcc = Math.max(bestAcc, acc);
    if (acc >= TARGET && !solvedSet.has(dataset)) {
      solvedSet = new Set([...solvedSet, dataset]);
      sfx.chime();
      const name = DATASETS.find((d) => d.id === dataset)!.name;
      const left = offered.filter((d) => !solvedSet.has(d));
      message = {
        mood: 'cheer',
        text: `${Math.round(acc * 100)}% on ${name.toLowerCase()} after ${net.epochs} epochs.${left.length && solvedSet.size < need.solve ? ' Now try another dataset.' : ''}`,
      };
    }
    const goal = solvedSet.size >= Math.min(need.solve, offered.length) && sizesTried.size >= Math.min(need.sizes, sizes.length);
    if (!goal) return;
    const m = { solved: solvedSet.size, sizesTried: sizesTried.size, bestAccuracy: Math.round(bestAcc * 100), epochs: totalEpochs, mults: totalMults };
    if (!reported) {
      sfx.fanfare();
      reported = m;
      oncomplete(m);
    } else if (m.solved > reported.solved || m.sizesTried > reported.sizesTried) {
      reported = m;
      oncomplete(m);
    }
  }

  onMount(() => {
    draw();
    // The map is drawn on a canvas, so redraw it when the light/dark theme changes.
    const mo = new MutationObserver(draw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  });
  onDestroy(pause);

  // ---- loss chart
  const LW = 300;
  const LH = 120;
  const lossPath = $derived.by(() => {
    void tick;
    const h = history;
    const top = Math.max(0.8, h[0] ?? 0.8);
    const span = Math.max(50, h.length - 1);
    const stride = Math.max(1, Math.floor(h.length / 150));
    let d = '';
    for (let i = 0; i < h.length; i += stride) d += `${d ? 'L' : 'M'} ${(30 + (i / span) * (LW - 38)).toFixed(1)} ${(8 + (1 - h[i] / top) * (LH - 30)).toFixed(1)} `;
    return { d, top, span };
  });

  // ---- network diagram
  const NW = 300;
  const NH = 186;
  const hy = (j: number) => (hidden === 1 ? NH / 2 : 18 + (j * (NH - 36)) / (hidden - 1));
  const net2 = $derived.by(() => {
    void tick;
    return { w1: Array.from(net.w1), w2: Array.from(net.w2) };
  });
  const width = (w: number) => 0.6 + Math.min(5, Math.abs(w) * 1.4);
  const fmtInt = (v: number) => v.toLocaleString('en-GB');
</script>

<div class="mn" bind:this={root} data-dataset={dataset} data-solved={[...solvedSet].join(' ')} data-playing={playing}>
  <div class="card mapcard">
    <p class="eyebrow">Decision map <span class="muted">(coral = output above 0.5)</span></p>
    <div class="mapwrap" role="img" aria-label="Decision map: the network's prediction across the input square, with the training points. Accuracy {Math.round(stats.acc * 100)}%.">
      <canvas bind:this={mapCanvas} width={MAP} height={MAP} aria-hidden="true"></canvas>
      <span class="ax x mono">input 1 →</span>
      <span class="ax y mono">input 2 →</span>
    </div>
  </div>

  <div class="mid">
    <div class="card netcard">
      <p class="eyebrow">The network: 2 → {hidden} → 1</p>
      <div class="netdiag" style="width: {NW}px; height: {NH}px">
        <svg viewBox="0 0 {NW} {NH}" aria-hidden="true">
          {#each Array.from({ length: hidden }) as _, j (j)}
            <line x1="34" y1={NH / 2 - 40} x2={150 - MINI / 2} y2={hy(j)} class={['edge', (net2.w1[2 * j] ?? 0) >= 0 ? 'pos' : 'neg']} style="stroke-width: {width(net2.w1[2 * j] ?? 0)}" />
            <line x1="34" y1={NH / 2 + 40} x2={150 - MINI / 2} y2={hy(j)} class={['edge', (net2.w1[2 * j + 1] ?? 0) >= 0 ? 'pos' : 'neg']} style="stroke-width: {width(net2.w1[2 * j + 1] ?? 0)}" />
            <line x1={150 + MINI / 2} y1={hy(j)} x2="262" y2={NH / 2} class={['edge', (net2.w2[j] ?? 0) >= 0 ? 'pos' : 'neg']} style="stroke-width: {width(net2.w2[j] ?? 0)}" />
          {/each}
          <circle cx="22" cy={NH / 2 - 40} r="14" class="node" />
          <circle cx="22" cy={NH / 2 + 40} r="14" class="node" />
          <text x="22" y={NH / 2 - 36} text-anchor="middle" class="nlabel">1</text>
          <text x="22" y={NH / 2 + 44} text-anchor="middle" class="nlabel">2</text>
          <circle cx="276" cy={NH / 2} r="15" class="node out" />
          <text x="276" y={NH / 2 + 4} text-anchor="middle" class="nlabel">out</text>
        </svg>
        {#each Array.from({ length: hidden }) as _, j (j)}
          <canvas class="mini" bind:this={miniCanvases[j]} width={MINI} height={MINI} style="left: {150 - MINI / 2}px; top: {hy(j) - MINI / 2}px" aria-hidden="true"></canvas>
        {/each}
      </div>
      <p class="key"><span class="k pos"></span> positive <span class="k neg"></span> negative weight</p>
      <p class="key">Squares: what each hidden neuron responds to</p>
    </div>
    <div class="card losscard">
      <svg viewBox="0 0 {LW} {LH}" role="img" aria-label="Loss over training: now {stats.loss.toFixed(3)}">
        <line x1="30" y1="8" x2="30" y2={LH - 22} class="axis" />
        <line x1="30" y1={LH - 22} x2={LW - 8} y2={LH - 22} class="axis" />
        <text x="26" y="14" text-anchor="end" class="tl">{lossPath.top.toFixed(1)}</text>
        <text x="26" y={LH - 22} text-anchor="end" class="tl">0</text>
        <text x={LW - 8} y={LH - 8} text-anchor="end" class="tl">{lossPath.span} epochs</text>
        <text x="34" y={LH - 8} class="tl">loss ↓ over epochs →</text>
        <path d={lossPath.d} class="lossline" />
      </svg>
    </div>
  </div>

  <div class="card side">
    {#if offered.length > 1}
      <p class="eyebrow">Dataset</p>
      <div class="row" role="radiogroup" aria-label="Dataset">
        {#each DATASETS.filter((d) => offered.includes(d.id)) as d (d.id)}
          <button class={['opt', 'ds', { on: dataset === d.id }]} data-ds={d.id} role="radio" aria-checked={dataset === d.id} onclick={() => pickDataset(d.id)}>
            {d.name}{#if solvedSet.has(d.id)}<span aria-label="trained">&nbsp;✓</span>{/if}
          </button>
        {/each}
      </div>
    {/if}
    {#if sizes.length > 1}
      <p class="eyebrow">Hidden neurons</p>
      <div class="row" role="radiogroup" aria-label="Hidden neurons">
        {#each sizes as h (h)}
          <button class={['opt', 'hs', { on: hidden === h }]} data-h={h} role="radio" aria-checked={hidden === h} onclick={() => pickHidden(h)}>{h}</button>
        {/each}
      </div>
    {/if}
    <p class="eyebrow">Learning rate</p>
    <div class="row" role="radiogroup" aria-label="Learning rate">
      {#each LEARNING_RATES as r (r)}
        <button class={['opt', 'mono', { on: lr === r }]} role="radio" aria-checked={lr === r} onclick={() => (lr = r)}>{r}</button>
      {/each}
    </div>
    <div class="row controls">
      <button class="ctl play-btn" onclick={play} aria-pressed={playing}>{playing ? 'Pause' : 'Play'}</button>
      <button class="ctl step-btn" onclick={step}>Step</button>
      <button class="ctl ghost" onclick={reset}>Reset weights</button>
    </div>
    <label class="speed"><span>Speed</span><input type="range" min="0" max={SPEEDS.length - 1} step="1" bind:value={speed} aria-valuetext={SPEEDS[speed].name} /><span class="mono">{SPEEDS[speed].name}</span></label>
    <dl class="stats">
      <div class="accbox"><dt>Accuracy</dt><dd class={['mono', 'acc', { good: stats.acc >= TARGET }]} data-testid="accuracy">{Math.round(stats.acc * 100)}%</dd></div>
      <div><dt>Epoch</dt><dd class="mono">{stats.epoch}</dd></div>
      <div><dt>Loss</dt><dd class="mono">{stats.loss.toFixed(3)}</dd></div>
      <div class="wide"><dt>Multiplications so far</dt><dd class="mono">{fmtInt(stats.mults)}</dd></div>
    </dl>
  </div>

  <div class="say">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    {#key message.text}<p class="say-text" aria-live="polite">{message.text}</p>{/key}
  </div>
</div>

<style>
  .mn {
    display: grid;
    grid-template-columns: auto auto minmax(0, 1fr);
    gap: 12px;
    align-items: start;
  }
  .eyebrow {
    margin: 0 0 6px;
  }
  .muted {
    text-transform: none;
    letter-spacing: 0;
    color: var(--ink-faint);
  }
  .mapcard {
    padding: 10px 12px 12px;
  }
  .mapwrap {
    position: relative;
    padding: 0 0 18px 18px;
  }
  canvas {
    display: block;
  }
  .mapwrap canvas {
    width: 300px;
    height: 300px;
    border-radius: 8px;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .ax {
    position: absolute;
    font-size: 11px;
    color: var(--ink-soft);
  }
  .ax.x {
    bottom: 0;
    left: 50%;
    transform: translateX(-50%);
  }
  .ax.y {
    left: -26px;
    top: 50%;
    transform: rotate(-90deg);
  }
  .mid {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .netcard,
  .losscard {
    padding: 10px 12px;
  }
  .netdiag {
    position: relative;
  }
  .netdiag svg {
    position: absolute;
    inset: 0;
  }
  .edge.pos {
    stroke: var(--mint);
  }
  .edge.neg {
    stroke: var(--rose);
  }
  .node {
    fill: var(--surface-2);
    stroke: var(--ink-soft);
    stroke-width: 2;
  }
  .node.out {
    stroke: var(--accent);
  }
  .nlabel {
    font-family: var(--font-mono);
    font-size: 10px;
    fill: var(--ink);
  }
  .mini {
    position: absolute;
    width: 30px;
    height: 30px;
    border-radius: 6px;
    border: 2px solid var(--ink-soft);
    image-rendering: pixelated;
  }
  .key {
    margin: 2px 0 0;
    font-size: 11px;
    color: var(--ink-soft);
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
    max-width: 300px;
  }
  .k {
    display: inline-block;
    width: 14px;
    height: 4px;
    border-radius: 2px;
  }
  .k.pos {
    background: var(--mint);
  }
  .k.neg {
    background: var(--rose);
    margin-left: 6px;
  }
  .losscard svg {
    width: 300px;
    height: 120px;
    display: block;
  }
  .axis {
    stroke: var(--ink-soft);
  }
  .tl {
    font-family: var(--font-mono);
    font-size: 10px;
    fill: var(--ink-soft);
  }
  .lossline {
    fill: none;
    stroke: var(--primary);
    stroke-width: 2.5;
    stroke-linejoin: round;
  }
  .side {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .row {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-bottom: 4px;
  }
  .opt,
  .ctl {
    min-height: 44px;
    padding: 0 10px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-tiny);
    cursor: pointer;
    flex: 1 1 auto;
  }
  .opt.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
    font-weight: 700;
  }
  .ctl.play-btn {
    font-weight: 700;
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
    min-width: 76px;
  }
  .ctl.ghost {
    color: var(--ink-soft);
  }
  .speed {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 8px;
    align-items: center;
    font-size: var(--fs-tiny);
  }
  .speed input {
    accent-color: var(--primary);
    height: 28px;
  }
  .stats {
    margin: 4px 0 0;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .stats div {
    background: var(--surface-2);
    border-radius: var(--radius-sm);
    padding: 4px 8px;
  }
  .stats .accbox {
    grid-row: span 2;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .stats .wide {
    grid-column: 1 / -1;
  }
  .stats dt {
    font-size: 11px;
    color: var(--ink-soft);
  }
  .stats dd {
    margin: 0;
    font-weight: 700;
    font-size: var(--fs-small);
  }
  .stats dd.acc {
    font-size: var(--fs-h2);
  }
  .stats dd.acc.good {
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .stats dd.acc.good {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .say {
    grid-column: 1 / -1;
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

  /* iPad held upright: the map and the network side by side, the controls below. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .mn {
      grid-template-columns: auto auto;
      justify-content: center;
    }
    .side {
      grid-column: 1 / -1;
    }
  }
</style>
