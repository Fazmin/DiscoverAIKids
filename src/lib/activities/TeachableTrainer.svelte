<!--
  Teachable Trainer (Lab 6). Train an image classifier on doodles drawn in code. Pick
  which drawings from each drawer (sun, house, fish) go into the training set, then
  test the model on 12 new doodles it has never seen, including tricky ones (a sun
  with no rays, a tall house, a fish facing the other way). Each test shows the
  prediction, a confidence (the share of the 3 nearest neighbours that voted for it)
  and, when picked, what the model "sees": the drawing centred and shrunk to 8 × 8
  numbers, plus the 3 training doodles it found most similar.

  Built-in drawings only: a camera version may come later, and only if a grown-up
  turns the camera on.

  props: { target?: number,   // test doodles right to finish (default 11 of 12)
           start?: number }   // doodles of each kind already in the training set (default 1)
  metrics: { examples, tests, bestCorrect, firstCorrect, testSize }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { CLASSES, CLASS_INFO, FEAT, GRID, POOL_SIZE, classify, testSet, trainingPool, type Doodle, type DoodleClass, type Guess } from '$lib/sims/doodles';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  const tests = testSet();
  // svelte-ignore state_referenced_locally
  const target = Math.max(1, Math.min(tests.length, Number(props.target ?? 11)));
  // svelte-ignore state_referenced_locally
  const start = Math.max(0, Math.min(POOL_SIZE, Number(props.start ?? 1)));
  const pools = Object.fromEntries(CLASSES.map((c) => [c, trainingPool(c)])) as Record<DoodleClass, Doodle[]>;

  let chosen = $state(new Set<string>(CLASSES.flatMap((c) => pools[c].slice(0, start).map((d) => d.id))));
  let results = $state<(Guess | null)[] | null>(null);
  let stale = $state(false);
  let history = $state<number[]>([]);
  let picked = $state(0);
  let done = false;
  let message = $state({ mood: 'talk', text: 'The training set has one doodle of each kind. Test the model, then look closely at its mistakes.' });

  const train = $derived(CLASSES.flatMap((c) => pools[c].filter((d) => chosen.has(d.id))));
  const counts = $derived(Object.fromEntries(CLASSES.map((c) => [c, pools[c].filter((d) => chosen.has(d.id)).length])) as Record<DoodleClass, number>);
  const correct = $derived(results ? results.filter((g, i) => g?.cls === tests[i].cls).length : 0);
  const sel = $derived(results ? results[picked] : null);

  function toggle(d: Doodle) {
    const next = new Set(chosen);
    if (next.has(d.id)) next.delete(d.id);
    else next.add(d.id);
    chosen = next;
    sfx.pop();
    if (results) stale = true;
  }

  function runTest() {
    if (train.length === 0) return;
    results = tests.map((t) => classify(train, t.features, 3));
    stale = false;
    history = [...history, correct];
    const wrong = tests.filter((t, i) => results![i]?.cls !== t.cls);
    picked = wrong.length ? tests.indexOf(wrong[0]) : 0;
    const missing = CLASSES.filter((c) => counts[c] === 0);
    if (correct >= target || chosen.size === CLASSES.length * POOL_SIZE) {
      sfx.fanfare();
      message = {
        mood: 'cheer',
        text: `${correct} of ${tests.length} right with ${train.length} examples. More varied examples taught it the tricky drawings. ${correct < tests.length ? 'Its last mistake shows the limits of comparing pixels.' : ''}`,
      };
      if (!done) {
        done = true;
        oncomplete({ examples: train.length, tests: history.length, bestCorrect: Math.max(...history), firstCorrect: history[0], testSize: tests.length });
      }
    } else if (missing.length) {
      sfx.soft();
      message = { mood: 'oops', text: `With no ${CLASS_INFO[missing[0]].name.toLowerCase()} examples at all, the model can never answer “${CLASS_INFO[missing[0]].name}”. Add some!` };
    } else {
      sfx.chime();
      const w = wrong[0];
      message = {
        mood: 'think',
        text: `${correct} of ${tests.length} right. It thought the ${w.variant === 'typical' ? '' : 'unusual '}${CLASS_INFO[w.cls].name.toLowerCase()} was a ${CLASS_INFO[results[tests.indexOf(w)]!.cls].name.toLowerCase()}. Which kind of drawing is missing from your training set?`,
      };
    }
  }

  const path = (d: Doodle) => d.strokes.map((s) => s.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)}`).join(' ')).join(' ');
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  let seeCanvas = $state<HTMLCanvasElement | null>(null);
  $effect(() => {
    const ctx = seeCanvas?.getContext('2d');
    const d = tests[picked];
    if (!ctx || !d) return;
    const img = ctx.createImageData(GRID, GRID);
    for (let i = 0; i < d.centred.length; i++) {
      const v = 255 - Math.round(d.centred[i] * 255);
      img.data.set([v, v, v, 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
  });
</script>

<div class="tt tier-{tier}">
  <section class="left">
    <div class="card train">
      <p class="eyebrow">Training set · {train.length} doodles · tap to add or remove</p>
      {#each CLASSES as c (c)}
        <div class="drawer" data-class={c}>
          <p class="dname"><span class="emoji">{CLASS_INFO[c].emoji}</span> {CLASS_INFO[c].name} <span class="mono count">{counts[c]}/{POOL_SIZE}</span></p>
          <div class="thumbs">
            {#each pools[c] as d (d.id)}
              <button
                class={['thumb', { in: chosen.has(d.id) }]}
                data-id={d.id}
                aria-pressed={chosen.has(d.id)}
                aria-label="{CLASS_INFO[c].name} drawing {pools[c].indexOf(d) + 1}{d.variant === 'typical' ? '' : ` (${d.variant === 'noRays' ? 'no rays' : d.variant === 'facingLeft' ? 'facing left' : d.variant})`}"
                onclick={() => toggle(d)}
              >
                <svg viewBox="0 0 1 1" aria-hidden="true"><path d={path(d)} /></svg>
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
    <div class="say">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p class="say-text" aria-live="polite">{message.text}</p>
    </div>
    <p class="cam">📷 This trainer uses built-in drawings. A camera version may come later, and only if a grown-up turns the camera on.</p>
  </section>

  <section class="card test">
    <div class="thead">
      <Button class="run-test" disabled={train.length === 0} onclick={runTest}>{results ? 'Test again' : 'Test on 12 new doodles'} ▶</Button>
      <p class="score" aria-live="polite">
        {#if results}
          <b class="mono">{correct}/{tests.length}</b> right{stale ? ' (training set changed: test again)' : ''}
        {:else}
          Not tested yet
        {/if}
      </p>
    </div>
    {#if history.length > 1}
      <p class="hist mono">Tests so far: {history.join(' → ')}</p>
    {/if}
    <div class={['grid', { stale }]}>
      {#each tests as t, i (t.id)}
        {const g = $derived(results?.[i] ?? null)}
        <button class={['tcard', { sel: picked === i && results, ok: g && g.cls === t.cls, bad: g && g.cls !== t.cls }]} data-test={i} aria-label="Test doodle {i + 1}{g ? `: predicted ${CLASS_INFO[g.cls].name}, ${pct(g.confidence)} sure, ${g.cls === t.cls ? 'right' : `wrong, it is a ${CLASS_INFO[t.cls].name}`}` : ''}" onclick={() => (picked = i)} disabled={!results}>
          <svg viewBox="0 0 1 1" aria-hidden="true"><path d={path(t)} /></svg>
          {#if g}
            <span class="pred"><span class="emoji">{CLASS_INFO[g.cls].emoji}</span> {g.cls === t.cls ? '✓' : '✗'}</span>
            <span class="conf"><span style="width: {g.confidence * 100}%"></span></span>
            <span class="mono pct">{pct(g.confidence)}</span>
          {:else}
            <span class="pred muted">?</span>
          {/if}
        </button>
      {/each}
    </div>
    {#if sel && results}
      <div class="detail">
        <div class="sees">
          <p class="eyebrow">What the model sees</p>
          <div class="seerow">
            <canvas bind:this={seeCanvas} width={GRID} height={GRID} aria-hidden="true"></canvas>
            <span aria-hidden="true">→</span>
            <svg class="feat" viewBox="0 0 {FEAT} {FEAT}" role="img" aria-label="64 numbers: the average ink in each 4 by 4 block">
              {#each tests[picked].features as v, i (i)}
                <rect x={i % FEAT} y={Math.floor(i / FEAT)} width="0.94" height="0.94" style="opacity: {0.08 + Math.min(1, v * 2.2) * 0.92}" />
              {/each}
            </svg>
          </div>
          <p class="tiny">Centred, then 8 × 8 = 64 numbers</p>
        </div>
        <div class="nn">
          <p class="eyebrow">3 nearest examples · votes</p>
          <div class="nnrow">
            {#each sel.neighbours as n (n.d.id)}
              <span class="nbr">
                <svg viewBox="0 0 1 1" aria-hidden="true"><path d={path(n.d)} /></svg>
                <span class="mono tiny"><span class="emoji">{CLASS_INFO[n.d.cls].emoji}</span> d={n.dist.toFixed(2)}</span>
              </span>
            {/each}
          </div>
        </div>
      </div>
    {:else}
      <p class="tiny wait">Test the model, then pick any result to see why it guessed that.</p>
    {/if}
  </section>
</div>

<style>
  .tt {
    display: grid;
    grid-template-columns: 516px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .left {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .train {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .eyebrow {
    margin: 0;
  }
  .dname {
    margin: 0;
    font-size: var(--fs-small);
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .count {
    margin-left: auto;
    font-weight: 400;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .thumbs {
    display: grid;
    grid-template-columns: repeat(10, 46px);
    gap: 3px;
  }
  .thumb,
  .tcard {
    border: var(--w-line) solid var(--edge);
    background: var(--surface);
    border-radius: 8px;
    cursor: pointer;
    padding: 2px;
    color: var(--ink);
  }
  .thumb {
    width: 46px;
    height: 46px;
    opacity: 0.55;
  }
  .thumb.in {
    opacity: 1;
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 12%, var(--surface));
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  svg path {
    fill: none;
    stroke: currentColor;
    stroke-width: 0.045;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .thumb svg,
  .tcard svg,
  .nbr svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .say-text {
    margin: 0;
    flex: 1;
    padding: 8px 12px;
    border-radius: var(--radius);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    font-size: var(--fs-small);
    line-height: 1.35;
  }
  .cam {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .test {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .thead {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .score {
    margin: 0;
    font-size: var(--fs-small);
  }
  .score b {
    font-size: var(--fs-h3);
  }
  .hist {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 5px;
  }
  .grid.stale {
    opacity: 0.55;
  }
  .tcard {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 4px;
    min-height: 44px;
  }
  .tcard:disabled {
    cursor: default;
  }
  .tcard svg {
    width: 52px;
  }
  .tcard.ok {
    border-color: color-mix(in srgb, var(--mint) 70%, var(--line));
  }
  .tcard.bad {
    border-color: var(--rose);
    background: color-mix(in srgb, var(--rose) 10%, var(--surface));
  }
  .tcard.sel {
    box-shadow: 0 0 0 3px var(--primary);
  }
  .pred {
    font-size: var(--fs-small);
    font-weight: 700;
  }
  .muted {
    color: var(--ink-faint);
  }
  .conf {
    width: 100%;
    height: 6px;
    border-radius: 3px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .conf span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .pct {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .detail {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px;
    border-top: 2px solid var(--edge-soft);
    padding-top: 8px;
  }
  .sees,
  .nn {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .seerow {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-soft);
  }
  canvas {
    width: 64px;
    height: 64px;
    image-rendering: pixelated;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 4px;
  }
  .feat {
    width: 64px;
    height: 64px;
    background: var(--surface-2);
    border-radius: 4px;
  }
  .feat rect {
    fill: var(--ink);
  }
  .nnrow {
    display: flex;
    gap: 8px;
  }
  .nbr {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 66px;
    padding: 3px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 8px;
    color: var(--ink);
  }
  .nbr svg {
    width: 46px;
  }
  .tiny {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .wait {
    padding: 8px 0;
  }

  /* iPad held upright: the training set above the test. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .tt {
      grid-template-columns: minmax(0, 1fr);
    }
    .tt > :first-child {
      justify-self: center;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .thumbs {
      grid-template-columns: repeat(5, 46px);
      justify-content: center;
    }
    .grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
</style>
