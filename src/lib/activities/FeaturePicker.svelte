<!--
  Choose two features to tell cats from dogs. A scatter plot shows the training
  animals; a simple "nearest average" model draws its dividing line, and its accuracy
  is measured on held-out animals it never saw. Some features help a lot; some are
  useless. Students try several pairs and compare.

  props: { start?: [featureId, featureId], target?: number (0..1, default 0.9), pairs?: number (default 3) }
         featureId: weight · snout · ears · tail · fur · age
  metrics: { pairsTried, bestTest, worstTest }   (accuracies in %)
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { FEATURES, KINDS, evaluate, feature, makePetData, pairKey, squeeze, unsqueeze, type FeatureId, type Model, type Pet } from '$lib/sims/features';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const [sx0, sy0]: [FeatureId, FeatureId] = props.start ?? ['tail', 'fur'];
  // svelte-ignore state_referenced_locally
  const target: number = props.target ?? 0.9;
  // svelte-ignore state_referenced_locally
  const needPairs: number = props.pairs ?? 3;

  const data = makePetData(3, 60, 60);
  const W = 540;
  const H = 400;
  const L = 58;
  const R = 14;
  const T = 14;
  const B = 50;
  const LO = -0.05;
  const HI = 1.05;

  let fx = $state<FeatureId>(sx0);
  let fy = $state<FeatureId>(sy0);
  let showTest = $state(false);
  let tried = $state<{ key: string; fx: FeatureId; fy: FeatureId; test: number }[]>([]);
  let message = $state({ mood: 'talk', text: 'These two features are a start. Can the model tell cats from dogs with them? Try other pairs.' });

  const result = $derived(evaluate(data, fx, fy));
  const best = $derived(tried.reduce((m, t) => Math.max(m, t.test), 0));

  const px = (t: number) => L + ((t - LO) / (HI - LO)) * (W - L - R);
  const py = (t: number) => H - B - ((t - LO) / (HI - LO)) * (H - T - B);
  const pt = (m: Model, p: Pet) => {
    const [x, y] = squeeze(m, p);
    return { x: px(Math.min(HI, Math.max(LO, x))), y: py(Math.min(HI, Math.max(LO, y))) };
  };

  /** The part of the plot rectangle (in squeezed units) where cats win. */
  function catRegion(m: Model) {
    const [c0, c1] = m.centres;
    const nx = c1[0] - c0[0];
    const ny = c1[1] - c0[1];
    const k = (c1[0] ** 2 + c1[1] ** 2 - c0[0] ** 2 - c0[1] ** 2) / 2;
    const side = (p: number[]) => k - (nx * p[0] + ny * p[1]); // > 0: closer to the cat average
    const rect = [
      [LO, LO],
      [HI, LO],
      [HI, HI],
      [LO, HI],
    ];
    const out: number[][] = [];
    for (let i = 0; i < rect.length; i++) {
      const a = rect[i];
      const b = rect[(i + 1) % rect.length];
      const sa = side(a);
      const sb = side(b);
      if (sa >= 0) out.push(a);
      if (sa >= 0 !== sb >= 0) {
        const t = sa / (sa - sb);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    return out;
  }
  const region = $derived(catRegion(result.model));
  const regionPath = $derived(region.length ? 'M' + region.map((p) => `${px(p[0]).toFixed(1)} ${py(p[1]).toFixed(1)}`).join(' L') + ' Z' : '');
  const boundaryLine = $derived(region.filter((p) => !(Math.abs(p[0] - LO) < 1e-9 || Math.abs(p[0] - HI) < 1e-9) || !(Math.abs(p[1] - LO) < 1e-9 || Math.abs(p[1] - HI) < 1e-9)));

  const ticks = [0, 0.5, 1];
  const fmt = (id: FeatureId, v: number) => v.toFixed(feature(id).digits);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const right = $derived(Math.round(result.test * data.test.length));

  function record() {
    const key = pairKey(fx, fy);
    const acc = result.test;
    if (!tried.some((t) => t.key === key)) tried = [...tried, { key, fx, fy, test: acc }];
    const nx = feature(fx).name.toLowerCase();
    const ny = feature(fy).name.toLowerCase();
    if (acc >= target) {
      sfx.chime();
      message = { mood: 'cheer', text: `${pct(acc)} on animals the model never saw. ${feature(fx).name} and ${ny} really do separate cats from dogs.` };
    } else if (acc <= 0.62) {
      sfx.soft();
      message = { mood: 'think', text: `Only ${pct(acc)}, close to guessing. Cats and dogs overlap completely on ${nx} and ${ny}: those features are useless here.` };
    } else {
      message = { mood: 'talk', text: `${pct(acc)}: one of these features is helping. Can you find a better partner for it?` };
    }
    report();
  }

  let reported: Record<string, number> | null = null;
  function report() {
    if (tried.length < needPairs || best < target) return;
    const m = {
      pairsTried: tried.length,
      bestTest: Math.round(best * 100),
      worstTest: Math.round(Math.min(...tried.map((t) => t.test)) * 100),
    };
    if (!reported) sfx.fanfare();
    if (!reported || m.pairsTried > reported.pairsTried) {
      reported = m;
      oncomplete(m);
    }
  }

  function choose(axis: 'x' | 'y', id: FeatureId) {
    if (axis === 'x') {
      if (id === fy) fy = fx;
      fx = id;
    } else {
      if (id === fx) fx = fy;
      fy = id;
    }
    sfx.pop();
    record();
  }

  // The starting pair counts as the first experiment.
  tried = [{ key: pairKey(sx0, sy0), fx: sx0, fy: sy0, test: evaluate(data, sx0, sy0).test }];
</script>

<div class="fp">
  <div class="left">
    <div class="card plot">
      <svg viewBox="0 0 {W} {H}" role="img" aria-label="Scatter plot of training cats and dogs by {feature(fx).name} and {feature(fy).name}, with the model's dividing line. Test accuracy {pct(result.test)}.">
        <rect x={px(LO)} y={py(HI)} width={px(HI) - px(LO)} height={py(LO) - py(HI)} class="dog-zone" />
        {#if regionPath}<path d={regionPath} class="cat-zone" />{/if}
        {#if boundaryLine.length === 2}
          <line x1={px(boundaryLine[0][0])} y1={py(boundaryLine[0][1])} x2={px(boundaryLine[1][0])} y2={py(boundaryLine[1][1])} class="boundary" />
        {/if}

        {#each ticks as t (t)}
          <line x1={px(t)} y1={py(LO)} x2={px(t)} y2={py(LO) + 5} class="tick" />
          <text x={px(t)} y={py(LO) + 18} text-anchor="middle" class="tick-label">{fmt(fx, unsqueeze(result.model, 0, t))}</text>
          <line x1={px(LO) - 5} y1={py(t)} x2={px(LO)} y2={py(t)} class="tick" />
          <text x={px(LO) - 8} y={py(t) + 4} text-anchor="end" class="tick-label">{fmt(fy, unsqueeze(result.model, 1, t))}</text>
        {/each}
        <text x={(px(LO) + px(HI)) / 2} y={H - 8} text-anchor="middle" class="axis">{feature(fx).name} ({feature(fx).unit}) →</text>
        <text x="14" y={(py(LO) + py(HI)) / 2} text-anchor="middle" class="axis" transform="rotate(-90 14 {(py(LO) + py(HI)) / 2})">{feature(fy).name} ({feature(fy).unit}) →</text>

        {#each data.train as p (p.id)}
          {const q = $derived(pt(result.model, p))}
          {#if p.kind === 0}<circle cx={q.x} cy={q.y} r="5.5" class="pt cat" />{:else}<rect x={q.x - 5} y={q.y - 5} width="10" height="10" class="pt dog" />{/if}
        {/each}
        {#if showTest}
          {#each data.test as p (p.id)}
            {const q = $derived(pt(result.model, p))}
            {#if p.kind === 0}<circle cx={q.x} cy={q.y} r="5" class="tst cat" />{:else}<rect x={q.x - 4.5} y={q.y - 4.5} width="9" height="9" class="tst dog" />{/if}
          {/each}
        {/if}
        {#each result.model.centres as c, k (k)}
          <g transform="translate({px(c[0])} {py(c[1])})" class="centre c{k}">
            <circle r="11" />
            <path d="M -6 0 H 6 M 0 -6 V 6" />
          </g>
        {/each}
      </svg>
      <ul class="legend">
        <li><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5.5" class="pt cat" /></svg> Cat</li>
        <li><svg width="14" height="14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" class="pt dog" /></svg> Dog</li>
        <li><svg width="18" height="18" aria-hidden="true"><g transform="translate(9 9)" class="centre c0"><circle r="7.5" /><path d="M -4 0 H 4 M 0 -4 V 4" /></g></svg> Average (cats, dogs)</li>
        <li><label class="toggle"><input type="checkbox" bind:checked={showTest} /> Show held-out test animals (hollow)</label></li>
      </ul>
    </div>
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>

  <div class="side">
    <div class="card panel">
      {#each [['x', 'Across (x-axis)'], ['y', 'Up (y-axis)']] as [axis, label] (axis)}
        <p class="eyebrow">{label}</p>
        <div class="feats" role="radiogroup" aria-label={label}>
          {#each FEATURES as f (f.id)}
            {const on = $derived((axis === 'x' ? fx : fy) === f.id)}
            <button class={['feat', `f-${axis}`, { on }]} data-feature={f.id} role="radio" aria-checked={on} onclick={() => choose(axis as 'x' | 'y', f.id)}>{f.name}</button>
          {/each}
        </div>
      {/each}
    </div>

    <div class="card panel result">
      <div class="acc">
        <span class="eyebrow">Accuracy on {data.test.length} held-out animals</span>
        <span class="big mono" data-testid="test-acc">{pct(result.test)}</span>
        <span class="small mono">{right}/{data.test.length} right · training {pct(result.train)}</span>
      </div>
      <div class="bar" aria-hidden="true"><span style="width: {result.test * 100}%" class={{ good: result.test >= target }}></span><i style="left: 50%"></i></div>
      <p class="eyebrow">Your experiments: {tried.length} tried (goal {needPairs}), best {pct(best)}</p>
      <ol class="log">
        {#each tried.slice(-3).reverse() as t (t.key)}
          <li><span>{feature(t.fx).name} + {feature(t.fy).name}</span><b class="mono">{pct(t.test)}</b></li>
        {/each}
      </ol>
    </div>
  </div>
</div>

<style>
  .fp {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .left,
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .plot {
    padding: 8px 10px 8px;
  }
  .plot > svg {
    width: 100%;
    height: auto;
    display: block;
    max-height: 340px;
  }
  .dog-zone {
    fill: color-mix(in srgb, var(--sky) 14%, var(--surface));
  }
  .cat-zone {
    fill: color-mix(in srgb, var(--coral) 16%, var(--surface));
  }
  .boundary {
    stroke: var(--ink);
    stroke-width: 2;
    stroke-dasharray: 6 5;
    opacity: 0.7;
  }
  .tick {
    stroke: var(--ink-soft);
  }
  .tick-label {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .axis {
    font-size: 13px;
    fill: var(--ink);
    font-weight: 600;
  }
  .pt {
    stroke: var(--surface);
    stroke-width: 1.5;
  }
  .pt.cat {
    fill: var(--coral);
  }
  .pt.dog {
    fill: var(--sky);
  }
  .tst {
    fill: none;
    stroke-width: 2;
  }
  .tst.cat {
    stroke: var(--coral);
  }
  .tst.dog {
    stroke: var(--sky);
  }
  .centre circle {
    stroke: var(--ink);
    stroke-width: 2.5;
  }
  .centre path {
    stroke: var(--ink);
    stroke-width: 2.5;
  }
  .centre.c0 circle {
    fill: var(--coral);
  }
  .centre.c1 circle {
    fill: var(--sky);
  }
  .legend {
    list-style: none;
    margin: 4px 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    align-items: center;
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    cursor: pointer;
  }
  .toggle input {
    width: 20px;
    height: 20px;
    accent-color: var(--primary);
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .eyebrow {
    margin: 2px 0 0;
  }
  .feats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .feat {
    min-height: 44px;
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-tiny);
    line-height: 1.15;
    cursor: pointer;
  }
  .feat.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
    font-weight: 700;
  }
  .acc {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: baseline;
    column-gap: 10px;
  }
  .acc .eyebrow {
    grid-column: 1 / -1;
  }
  .big {
    font-size: var(--fs-h1);
    font-weight: 700;
    line-height: 1.1;
  }
  .small {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    text-align: right;
  }
  .bar {
    position: relative;
    height: 10px;
    border-radius: 6px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--sun);
    transition: width var(--dur) var(--ease-out);
  }
  .bar span.good {
    background: var(--mint);
  }
  .bar i {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--ink-soft);
  }
  .log {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: var(--fs-tiny);
  }
  .log li {
    display: flex;
    justify-content: space-between;
    border-bottom: 2px solid var(--edge-soft);
    padding: 2px 0;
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
</style>
