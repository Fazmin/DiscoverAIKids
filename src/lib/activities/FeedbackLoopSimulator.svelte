<!--
  The Feedback Loop Simulator (Lab 15, "The Loop"): a toy model of AI helping to build
  AI, permanently labelled "Toy model, not a prediction". Three sliders set the
  improvement per generation, a compute cap (bottleneck) and how often people review a
  generation. A chart of capability over generations redraws live, beside a dashed
  "no feedback" line. Flawed improvements (fixed by a seed) are caught by a review, or
  slip through and are copied forward. Three missions guide the exploration: make it
  compound, find the bottleneck, catch every flaw. Done when all three have been seen
  (in any order, at any time), which is always possible.

  props: { generations?: number (20), seed?: number (12), flawRate?: number (0.25),
           reviewCost?: number (0.25), yMax?: number (100: the largest y-axis scale;
           the axis picks 5×, 10×, 20×, 50× or 100× to fit the curves) }
  metrics: { missions, tried, reviewPercent }   // tried = distinct slider settings explored
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { CAPS, REVIEWS, makeFlaws, reviewLabel, simulate, summarise } from '$lib/sims/feedback';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const G: number = Math.max(8, Math.min(30, props.generations ?? 20));
  // svelte-ignore state_referenced_locally
  const flaws = makeFlaws(G, props.flawRate ?? 0.25, props.seed ?? 12);
  // svelte-ignore state_referenced_locally
  const reviewCost: number = props.reviewCost ?? 0.25;
  // svelte-ignore state_referenced_locally
  const Y_MAX: number = props.yMax ?? 100;
  const BADGE_TRIES = 20;

  let gainPct = $state(20);
  let capIdx = $state(CAPS.length - 1);
  let reviewIdx = $state(0);

  const settings = $derived({ gain: gainPct / 100, cap: CAPS[capIdx], review: REVIEWS[reviewIdx] });
  const gens = $derived(simulate(settings, { generations: G, reviewCost, flaws }));
  const sum = $derived(summarise(gens));

  // ---- missions
  type MissionId = 'compound' | 'bottleneck' | 'review';
  const MISSIONS: { id: MissionId; text: string }[] = [
    { id: 'compound', text: `Make it compound: reach 50× by generation ${G}` },
    { id: 'bottleneck', text: 'Find the bottleneck: set a cap of 10× or less' },
    { id: 'review', text: 'Catch every flaw with human review' },
  ];
  let done = $state<Record<MissionId, boolean>>({ compound: false, bottleneck: false, review: false });
  const doneCount = $derived(Object.values(done).filter(Boolean).length);
  const tried = new Set<string>(['20|6|0']);
  let completed = false;
  let reportedTries = 0;
  let message = $state({ mood: 'talk', text: 'Today’s AI is 1×. Each generation helps build the next. Move a slider and watch the curve redraw.' });

  function fmt(v: number) {
    if (v >= 1000) return Math.round(v).toLocaleString('en-GB');
    if (v >= 100) return v.toFixed(0);
    return v.toFixed(1);
  }

  let lastKey = '20|6|0';

  function changed(which: 'gain' | 'cap' | 'review') {
    const key = `${gainPct}|${capIdx}|${reviewIdx}`;
    if (key === lastKey) return; // the same setting again (e.g. a repeated input event)
    lastKey = key;
    tried.add(key);
    const s = sum;
    const cap = settings.cap;
    const newly: MissionId[] = [];
    if (!done.compound && s.final >= 50) newly.push('compound');
    if (!done.bottleneck && cap !== null && cap <= 10) newly.push('bottleneck');
    if (!done.review && s.flaws > 0 && s.missed === 0) newly.push('review');
    for (const m of newly) done[m] = true;

    if (newly.includes('compound')) {
      message = { mood: 'cheer', text: `Compounding! In this toy, each generation is better at improving the next, so the gains keep growing: ${fmt(s.final)}× here, against ${fmt(s.linear)}× without the feedback.` };
    } else if (newly.includes('bottleneck')) {
      message = { mood: 'cheer', text: `See the curve level off? Near the ${cap}× cap, experiments wait for computer time, so each generation gains less, however fast it could improve.` };
    } else if (newly.includes('review')) {
      message = { mood: 'cheer', text: `Every flaw caught: ${s.caught} of ${s.flaws}. Reviews trimmed some gains (${fmt(s.final)}× now), but no flaw was copied forward.` };
    } else if (which === 'review') {
      message =
        s.missed > 0
          ? { mood: 'think', text: `${s.caught} of ${s.flaws} flaws caught. ${s.missed} slipped through and got copied into every later generation.` }
          : { mood: 'talk', text: `Reviews slow each checked generation a little (by ${Math.round(reviewCost * 100)}%), but stop flaws spreading.` };
    } else if (which === 'cap') {
      message =
        cap === null
          ? { mood: 'talk', text: 'No cap: nothing slows the loop except the improvement rate itself. Real labs always face some limits.' }
          : { mood: 'think', text: `With a ${cap}× cap, gains shrink as capability gets close to it.` };
    } else {
      message = { mood: 'talk', text: `At ${gainPct}% per generation, the loop reaches ${fmt(s.final)}× by generation ${G}.` };
    }
    if (newly.length) sfx.chime();

    if (!completed && doneCount === MISSIONS.length) {
      completed = true;
      reportedTries = tried.size;
      sfx.fanfare();
      message = { mood: 'cheer', text: 'All three missions done! Keep experimenting: which single change slows the loop the most?' };
      oncomplete({ missions: MISSIONS.length, tried: tried.size, reviewPercent: Math.round(settings.review * 100) });
    } else if (completed && reportedTries < BADGE_TRIES && tried.size >= BADGE_TRIES) {
      reportedTries = tried.size;
      oncomplete({ missions: MISSIONS.length, tried: tried.size, reviewPercent: Math.round(settings.review * 100) });
    }
  }

  function reset() {
    gainPct = 20;
    capIdx = CAPS.length - 1;
    reviewIdx = 0;
    lastKey = '20|6|0';
    sfx.pop();
    message = { mood: 'talk', text: 'Back to the start: 20% per generation, no cap, no reviews.' };
  }

  // ---- chart geometry
  const W = 600;
  const H = 320;
  const L = 54;
  const R = 14;
  const T = 14;
  const B = 42;
  const PW = W - L - R;
  const PH = H - T - B;
  const SCALES = [5, 10, 20, 50, 100, 200, 500, 1000].filter((v) => v < Y_MAX).concat(Y_MAX);
  // The y-axis picks the smallest scale that fits the curves (and the cap), up to Y_MAX.
  const yMax = $derived.by(() => {
    const need = Math.max(sum.final, sum.linear, settings.cap ?? 0);
    return SCALES.find((v) => v >= need) ?? Y_MAX;
  });
  const x = (g: number) => L + (g / G) * PW;
  const y = (v: number) => T + PH - (v / yMax) * PH;
  const yc = (v: number) => y(Math.min(v, yMax));
  const yTicks = $derived(Array.from({ length: 6 }, (_, i) => (yMax / 5) * i));
  const xTicks = Array.from({ length: Math.floor(G / 5) + 1 }, (_, i) => i * 5);

  const line = (key: 'capability' | 'linear') =>
    gens.map((p, i) => `${i ? 'L' : 'M'} ${x(p.g).toFixed(1)} ${Math.max(-400, y(p[key])).toFixed(1)}`).join(' ');
  const loopPath = $derived(line('capability'));
  const linPath = $derived(line('linear'));
  const offChart = $derived(sum.final > yMax);
  const capLine = $derived(settings.cap !== null && settings.cap <= yMax ? settings.cap : null);
  const flawMarks = $derived(gens.filter((p) => p.flawed));
  const reviewed = $derived(gens.filter((p) => p.reviewed));
  const chartLabel = $derived(
    `Toy model, not a prediction. Capability over ${G} generations: ${fmt(sum.final)} times today with the feedback loop, ` +
      `${fmt(sum.linear)} times with the same gain every generation. ${sum.caught} of ${sum.flaws} flaws caught.`,
  );
</script>

<div class="fls tier-{tier}">
  <div class="main">
    <section class="chart card" aria-label="Chart">
      <div class="chart-head">
        <span class="eyebrow">Capability over generations</span>
        <span class="toy chip"><span class="emoji" aria-hidden="true">🧪</span> Toy model, not a prediction</span>
      </div>
      <svg viewBox="0 0 {W} {H}" role="img" aria-label={chartLabel}>
        <defs>
          <clipPath id="fls-plot"><rect x={L} y={T} width={PW} height={PH} /></clipPath>
        </defs>
        <rect x={L} y={T} width={PW} height={PH} rx="6" class="plot-bg" />
        {#each yTicks as t}
          <line x1={L} x2={L + PW} y1={y(t)} y2={y(t)} class="grid" />
          <text x={L - 8} y={y(t) + 4} text-anchor="end" class="tick mono">{+t.toFixed(1)}×</text>
        {/each}
        {#each xTicks as t}
          <text x={x(t)} y={T + PH + 18} text-anchor="middle" class="tick mono">{t}</text>
        {/each}
        <text x={L + PW / 2} y={H - 4} text-anchor="middle" class="axis">Generation</text>
        <text x={14} y={T + PH / 2} text-anchor="middle" class="axis" transform="rotate(-90 14 {T + PH / 2})">Capability (× today)</text>

        <g clip-path="url(#fls-plot)">
          {#each reviewed as p (p.g)}
            <rect x={x(p.g) - 4} y={T + PH - 9} width="8" height="9" rx="2" class="rev" />
          {/each}
          {#if capLine !== null}
            <line x1={L} x2={L + PW} y1={y(capLine)} y2={y(capLine)} class="cap" />
            <text x={L + PW - 6} y={y(capLine) < T + 18 ? y(capLine) + 16 : y(capLine) - 6} text-anchor="end" class="cap-label mono">cap {capLine}×</text>
          {/if}
          <path d={linPath} class="lin" />
          <path d={loopPath} class="loop" />
        </g>

        {#each flawMarks as p (p.g)}
          <g class={['flaw', p.caught ? 'caught' : 'missed']} transform="translate({x(p.g)} {Math.max(T + 9, yc(p.capability))})">
            <circle r="9" />
            <text y="4.5" text-anchor="middle">{p.caught ? '✓' : '✗'}</text>
          </g>
        {/each}

        {#if offChart}
          <g class="off">
            <rect x={L + 10} y={T + 8} width="206" height="26" rx="13" />
            <text x={L + 113} y={T + 25.5} text-anchor="middle" class="mono">↑ off the chart: {fmt(sum.final)}×</text>
          </g>
        {/if}
      </svg>
      <ul class="legend" aria-label="Legend">
        <li><span class="key k-loop"></span> With the feedback loop</li>
        <li><span class="key k-lin"></span> No feedback (same gain each time)</li>
        <li><span class="key k-cap"></span> Cap</li>
        <li><span class="key k-rev"></span> Reviewed</li>
        <li><span class="mark caught">✓</span> Flaw caught</li>
        <li><span class="mark missed">✗</span> Flaw slipped through</li>
      </ul>
    </section>

    <div class="say" aria-live="polite">
      <Bit size={50} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p>{message.text}</p>
    </div>
  </div>

  <section class="side">
    <div class="controls card">
      <label class="slider">
        <span class="s-head"><span>Improvement per generation</span><b class="mono val">{gainPct}%</b></span>
        <input class="s-gain" type="range" min="5" max="40" step="5" bind:value={gainPct} oninput={() => changed('gain')} aria-valuetext="{gainPct} percent" />
      </label>
      <label class="slider">
        <span class="s-head"><span>Compute cap (bottleneck)</span><b class="mono val">{settings.cap === null ? 'No cap' : `${settings.cap}×`}</b></span>
        <input class="s-cap" type="range" min="0" max={CAPS.length - 1} step="1" bind:value={capIdx} oninput={() => changed('cap')} aria-valuetext={settings.cap === null ? 'No cap' : `${settings.cap} times today`} />
      </label>
      <label class="slider">
        <span class="s-head"><span>Human review</span><b class="mono val">{reviewLabel(settings.review)}</b></span>
        <input class="s-review" type="range" min="0" max={REVIEWS.length - 1} step="1" bind:value={reviewIdx} oninput={() => changed('review')} aria-valuetext={reviewLabel(settings.review)} />
      </label>
      <p class="note">Each review trims that generation’s gain by {Math.round(reviewCost * 100)}% but catches any flaw in it.</p>
      <dl class="readout">
        <div><dt>Generation {G}</dt><dd class="mono">{fmt(sum.final)}×</dd></div>
        <div><dt>No feedback</dt><dd class="mono">{fmt(sum.linear)}×</dd></div>
        <div><dt>Flaws caught</dt><dd class="mono">{sum.caught} / {sum.flaws}</dd></div>
      </dl>
    </div>

    <div class="missions card">
      <div class="m-head">
        <span class="eyebrow">Missions <span class="mono">{doneCount}/{MISSIONS.length}</span></span>
        <button class="reset" type="button" onclick={reset}>Reset</button>
      </div>
      <ul>
        {#each MISSIONS as m (m.id)}
          <li class={['mission', { done: done[m.id] }]}>
            <span class="box" aria-hidden="true">{done[m.id] ? '✓' : ''}</span>
            <span>{m.text}</span>
            <span class="visually-hidden">{done[m.id] ? '(done)' : '(not yet)'}</span>
          </li>
        {/each}
      </ul>
    </div>
  </section>
</div>

<style>
  .fls {
    display: grid;
    grid-template-columns: minmax(0, 1.42fr) minmax(0, 1fr);
    gap: 14px;
    width: 100%;
  }
  .main {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .chart {
    flex: 1;
    padding: 12px 14px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .chart-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .chart-head .eyebrow {
    margin: 0;
  }
  .toy {
    background: var(--sun-soft);
    color: var(--amber-ink);
    font-size: var(--fs-tiny);
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .plot-bg {
    fill: var(--surface-2);
  }
  .grid {
    stroke: var(--line);
    stroke-width: 1;
  }
  .tick {
    fill: var(--ink-soft);
    font-size: 12px;
  }
  .axis {
    fill: var(--ink-soft);
    font-size: 13px;
    font-weight: 600;
  }
  .rev {
    fill: var(--mint);
    opacity: 0.8;
  }
  .cap {
    stroke: var(--sun-deep);
    stroke-width: 2;
    stroke-dasharray: 2 5;
    stroke-linecap: round;
  }
  .cap-label {
    fill: var(--amber-ink);
    font-size: 12px;
    font-weight: 700;
  }
  .lin {
    fill: none;
    stroke: var(--ink-faint);
    stroke-width: 2.5;
    stroke-dasharray: 7 6;
  }
  .loop {
    fill: none;
    stroke: var(--primary);
    stroke-width: 3.5;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .flaw circle {
    stroke-width: 2;
  }
  .flaw text {
    font-size: 12px;
    font-weight: 800;
  }
  .flaw.caught circle {
    fill: var(--mint-soft);
    stroke: var(--mint);
  }
  .flaw.caught text {
    fill: var(--mint-ink);
  }
  .flaw.missed circle {
    fill: var(--rose-soft);
    stroke: var(--rose);
  }
  .flaw.missed text {
    fill: var(--ink);
  }
  :global([data-theme='dark']) .flaw.caught text {
    fill: var(--mint);
  }
  .off rect {
    fill: var(--surface);
    stroke: var(--line);
  }
  .off text {
    fill: var(--ink);
    font-size: 12.5px;
    font-weight: 700;
  }
  .legend {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .key {
    display: inline-block;
    width: 22px;
    height: 0;
    border-top: 3.5px solid var(--primary);
  }
  .k-lin {
    border-top: 2.5px dashed var(--ink-faint);
  }
  .k-cap {
    border-top: 2.5px dotted var(--sun-deep);
  }
  .k-rev {
    width: 9px;
    height: 10px;
    border: none;
    border-radius: 2px;
    background: var(--mint);
  }
  .mark {
    display: inline-grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    font-size: 11px;
    font-weight: 800;
  }
  .mark.caught {
    background: var(--mint-soft);
    border: 2px solid var(--mint);
  }
  .mark.missed {
    background: var(--rose-soft);
    border: 2px solid var(--rose);
    color: var(--ink);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
  .controls {
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .slider {
    display: grid;
    gap: 0;
  }
  .s-head {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: var(--fs-small);
    font-weight: 600;
  }
  .val {
    color: var(--ink);
    white-space: nowrap;
  }
  input[type='range'] {
    width: 100%;
    height: 44px;
    margin: 0;
    accent-color: var(--primary);
    cursor: pointer;
  }
  .note {
    margin: 0 0 4px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .readout {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin: 0;
  }
  .readout div {
    padding: 6px 8px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .readout dt {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .readout dd {
    margin: 0;
    font-size: var(--fs-body);
    font-weight: 700;
  }
  .missions {
    padding: 10px 16px 12px;
  }
  .m-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .m-head .eyebrow {
    margin: 0;
  }
  .reset {
    min-height: 44px;
    padding: 0 14px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: var(--fs-small);
    font-weight: 600;
    cursor: pointer;
  }
  .reset:hover {
    background: var(--surface-2);
  }
  .missions ul {
    list-style: none;
    margin: 4px 0 0;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  .mission {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    font-size: var(--fs-small);
    line-height: 1.3;
  }
  .box {
    flex: none;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 6px;
    font-size: 14px;
    font-weight: 800;
  }
  .mission.done .box {
    border-color: var(--mint);
    background: var(--mint-soft);
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .mission.done .box {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .mission.done {
    color: var(--ink-soft);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 16px 6px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .say p {
    margin: 0;
    font-size: var(--fs-small);
  }
</style>
