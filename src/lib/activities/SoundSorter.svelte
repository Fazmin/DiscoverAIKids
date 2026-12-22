<!--
  Sound Sorter (Lab 7). A clap / snap / whistle classifier trained on sounds made in
  code (no microphone). Each sound becomes three numbers: energy (dB), spectral
  centroid (Hz) and zero-crossing rate (per second). Pick a pair of features: the map
  shows the 18 training sounds, each class's average (its centroid), and the regions
  a nearest-centroid classifier assigns to each class. Then test on 9 new sounds,
  including tricky ones (a far-away clap, a low whistle, a snap right by the
  microphone), and compare the pairs. Sounds play only if the Sounds setting is on.

  props: { pairs?: number }   // feature pairs to test before finishing (default 3: all of them)
  metrics: { pairsTried, bestCorrect, testSize, plays }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import {
    FEATURES,
    PAIRS,
    RATE,
    SOUND_CLASSES,
    SOUND_INFO,
    centroids,
    nearestCentroid,
    onAxis,
    pairKey,
    scaler,
    testClips,
    trainingClips,
    type Clip,
    type Feats,
    type Pair,
    type SoundClass,
  } from '$lib/sims/soundlab';
  import { sfx } from '$lib/sound';
  import { playSamples, soundsOn } from './parts/synthAudio';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const needPairs = Math.max(1, Math.min(PAIRS.length, Number(props.pairs ?? PAIRS.length)));
  const train = trainingClips();
  const tests = testClips();
  const cents = centroids(train);
  const sc = scaler(train);
  const sound = soundsOn();

  const W = 520;
  const H = 360;
  const PAD = { l: 58, r: 12, t: 12, b: 40 };
  const COLS = 52;
  const ROWS = 31;
  const SHORT: Record<string, string> = { energy: 'Energy', centroid: 'Centroid', zcr: 'Zero crossings' };

  let pair = $state<Pair>(PAIRS[1]);
  let results = $state<Record<string, { correct: number; preds: SoundClass[] }>>({});
  let picked = $state<Clip | null>(null);
  let plays = 0;
  let done = false;
  let message = $state({ mood: 'talk', text: 'Each dot is one training sound, placed by two of its numbers. The big + marks are each class’s average. Test the sorter on new sounds!' });

  const key = $derived(pairKey(pair));
  const tested = $derived(results[key]);
  const sx = (v: number) => PAD.l + onAxis(pair[0], v) * (W - PAD.l - PAD.r);
  const sy = (v: number) => H - PAD.b - onAxis(pair[1], v) * (H - PAD.t - PAD.b);
  const inv = (k: 'x' | 'y', t: number) => {
    const f = FEATURES[k === 'x' ? pair[0] : pair[1]];
    return f.lo + t * (f.hi - f.lo);
  };
  const cells = $derived.by(() => {
    const out: { x: number; y: number; c: SoundClass }[] = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const f = { energy: 0, centroid: 0, zcr: 0 } as Feats;
        f[pair[0]] = inv('x', (c + 0.5) / COLS);
        f[pair[1]] = inv('y', 1 - (r + 0.5) / ROWS);
        out.push({ x: c, y: r, c: nearestCentroid(f, cents, sc, pair).cls });
      }
    return out;
  });
  const ticks = (k: 'x' | 'y') => {
    const f = FEATURES[k === 'x' ? pair[0] : pair[1]];
    const step = f.unit === 'dB' ? 10 : f.hi > 7000 ? 2500 : 1000;
    const out: number[] = [];
    for (let v = Math.ceil(f.lo / step) * step; v <= f.hi; v += step) out.push(v);
    return out;
  };

  function setPair(p: Pair) {
    pair = p;
    sfx.pop();
    const r = results[pairKey(p)];
    message = r
      ? { mood: 'talk', text: `${SHORT[p[0]]} + ${SHORT[p[1]]}: ${r.correct} of ${tests.length} right when you tested it.` }
      : { mood: 'think', text: `${FEATURES[p[0]].name} and ${FEATURES[p[1]].name}. Where do the groups overlap? Test it to find out.` };
  }

  function runTest() {
    const preds = tests.map((t) => nearestCentroid(t.feats, cents, sc, pair).cls);
    const correct = preds.filter((p, i) => p === tests[i].cls).length;
    results = { ...results, [key]: { correct, preds } };
    const wrong = tests.filter((t, i) => preds[i] !== t.cls);
    const n = Object.keys(results).length;
    if (n >= needPairs) {
      const best = Object.entries(results).reduce((a, b) => (b[1].correct > a[1].correct ? b : a));
      const bestPair = PAIRS.find((p) => pairKey(p) === best[0])!;
      message = {
        mood: 'cheer',
        text: `Best pair: ${SHORT[bestPair[0]]} + ${SHORT[bestPair[1]]}, ${best[1].correct} of ${tests.length}. ${bestPair.includes('energy') ? '' : 'It ignores loudness, which changes with distance from the microphone. '}Choosing features is a big part of building a classifier.`,
      };
      if (!done) {
        done = true;
        sfx.fanfare();
        oncomplete({ pairsTried: n, bestCorrect: best[1].correct, testSize: tests.length, plays });
      }
    } else if (wrong.length === 0) {
      sfx.chime();
      message = { mood: 'cheer', text: `All ${tests.length} right with this pair! Try another pair to compare.` };
    } else {
      sfx.chime();
      const w = wrong[0];
      const loud = w.tricky === 'farClap' && pair.includes('energy');
      message = {
        mood: 'think',
        text: `${correct} of ${tests.length}. It called the ${w.label.toLowerCase()} a ${SOUND_INFO[preds[tests.indexOf(w)]].name.toLowerCase()}.${loud ? ' A far-away clap is quiet, so on the energy axis it sits with the snaps.' : ''} Try another pair.`,
      };
    }
  }

  function hear(c: Clip) {
    picked = c;
    if (sound) {
      plays += 1;
      playSamples(c.samples, RATE, 0.6);
    } else sfx.pop();
  }

  const fmt = (k: string, v: number) => (k === 'energy' ? `${v.toFixed(1)} dB` : `${Math.round(v).toLocaleString('en')} ${FEATURES[k as keyof typeof FEATURES].unit}`);
  const SHAPE: Record<SoundClass, string> = { clap: 'circle', snap: 'tri', whistle: 'sq' };
</script>

<div class="ss tier-{tier}">
  <section class="card plotcard">
    <svg viewBox="0 0 {W} {H}" role="img" aria-label="Map of the training sounds by {FEATURES[pair[0]].name} across and {FEATURES[pair[1]].name} up">
      {#each cells as c, i (i)}
        <rect
          x={PAD.l + (c.x * (W - PAD.l - PAD.r)) / COLS}
          y={PAD.t + (c.y * (H - PAD.t - PAD.b)) / ROWS}
          width={(W - PAD.l - PAD.r) / COLS + 0.5}
          height={(H - PAD.t - PAD.b) / ROWS + 0.5}
          class="cell {c.c}"
          shape-rendering="crispEdges"
        />
      {/each}
      {#each ticks('x') as t (t)}
        <text x={sx(t)} y={H - PAD.b + 15} class="tick">{t.toLocaleString('en')}</text>
      {/each}
      {#each ticks('y') as t (t)}
        <text x={PAD.l - 6} y={sy(t) + 4} class="tick end">{t.toLocaleString('en')}</text>
      {/each}
      <text x={(PAD.l + W - PAD.r) / 2} y={H - 6} class="axis">{FEATURES[pair[0]].name} ({FEATURES[pair[0]].unit}) →</text>
      <text x="12" y={(PAD.t + H - PAD.b) / 2} class="axis" transform="rotate(-90 12 {(PAD.t + H - PAD.b) / 2})">{FEATURES[pair[1]].name} ({FEATURES[pair[1]].unit}) →</text>

      {#each train as c (c.id)}
        {const x = $derived(sx(c.feats[pair[0]]))}
        {const y = $derived(sy(c.feats[pair[1]]))}
        {#if SHAPE[c.cls] === 'circle'}
          <circle cx={x} cy={y} r="5.5" class="pt {c.cls}" />
        {:else if SHAPE[c.cls] === 'tri'}
          <path d="M{x} {y - 6.5} L{x + 6} {y + 4.5} L{x - 6} {y + 4.5}Z" class="pt {c.cls}" />
        {:else}
          <rect x={x - 5} y={y - 5} width="10" height="10" class="pt {c.cls}" />
        {/if}
      {/each}
      {#each SOUND_CLASSES as k (k)}
        <g transform="translate({sx(cents[k][pair[0]])} {sy(cents[k][pair[1]])})" class="cent {k}">
          <path d="M-11 0 H11 M0 -11 V11" />
        </g>
      {/each}
      {#if tested}
        {#each tests as t, i (t.id)}
          <circle cx={sx(t.feats[pair[0]])} cy={sy(t.feats[pair[1]])} r={picked?.id === t.id ? 11 : 8} class={['test', tested.preds[i] === t.cls ? 'ok' : 'bad']} />
        {/each}
      {/if}
      {#if picked}
        <circle cx={sx(picked.feats[pair[0]])} cy={sy(picked.feats[pair[1]])} r="14" class="ring" />
      {/if}
    </svg>
    <p class="key">
      {#each SOUND_CLASSES as k (k)}
        <span class="kk"><span class="sw {k} {SHAPE[k]}"></span>{SOUND_INFO[k].name}</span>
      {/each}
      <span class="kk"><span class="plus">+</span> class average</span>
      <span class="kk"><span class="ring-k ok"></span>/<span class="ring-k bad"></span> test right / wrong</span>
    </p>
  </section>

  <section class="side">
    <div class="pairs" role="radiogroup" aria-label="Feature pair">
      {#each PAIRS as p (pairKey(p))}
        <button class={['pair', { on: key === pairKey(p), done: results[pairKey(p)] }]} role="radio" aria-checked={key === pairKey(p)} data-pair={pairKey(p)} onclick={() => setPair(p)}>
          <span>{SHORT[p[0]]} + {SHORT[p[1]]}</span>
          <span class="mono res">{results[pairKey(p)] ? `${results[pairKey(p)].correct}/${tests.length}` : '–'}</span>
        </button>
      {/each}
    </div>
    <div class="trow">
      <Button class="run-test" onclick={runTest}>Test on 9 new sounds ▶</Button>
      <span class="tiny">Pairs tested <span class="mono">{Object.keys(results).length}/{needPairs}</span></span>
    </div>

    <div class="tests" aria-label="Test sounds">
      {#each tests as t, i (t.id)}
        <button class={['tchip', { sel: picked?.id === t.id, ok: tested && tested.preds[i] === t.cls, bad: tested && tested.preds[i] !== t.cls }]} data-test={t.id} onclick={() => hear(t)}>
          <span class="tl">{sound ? '▶ ' : ''}{t.label}</span>
          {#if tested}
            <span class="tp">→ <span class="emoji">{SOUND_INFO[tested.preds[i]].emoji}</span> {tested.preds[i] === t.cls ? '✓' : '✗'}</span>
          {/if}
        </button>
      {/each}
    </div>
    <p class="feats mono" aria-live="polite">
      {#if picked}
        {picked.label}: {fmt('energy', picked.feats.energy)} · {fmt('centroid', picked.feats.centroid)} · {fmt('zcr', picked.feats.zcr)}
      {:else}
        Pick a test sound to {sound ? 'hear it and ' : ''}see its three numbers.
      {/if}
    </p>
    <div class="say">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p class="say-text" aria-live="polite">{message.text}</p>
    </div>
  </section>
</div>

<style>
  .ss {
    display: grid;
    grid-template-columns: 540px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .plotcard {
    padding: 8px 10px;
  }
  svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .cell.clap {
    fill: color-mix(in srgb, var(--coral) 16%, var(--surface));
  }
  .cell.snap {
    fill: color-mix(in srgb, var(--sky) 18%, var(--surface));
  }
  .cell.whistle {
    fill: color-mix(in srgb, var(--sun) 22%, var(--surface));
  }
  .tick {
    font-size: 11px;
    fill: var(--ink-soft);
    text-anchor: middle;
    font-family: var(--font-mono);
  }
  .tick.end {
    text-anchor: end;
  }
  .axis {
    font-size: 12.5px;
    fill: var(--ink-soft);
    text-anchor: middle;
  }
  .pt {
    stroke: var(--surface);
    stroke-width: 1.5;
  }
  .pt.clap,
  .sw.clap {
    fill: var(--coral);
    background: var(--coral);
  }
  .pt.snap,
  .sw.snap {
    fill: var(--sky);
    background: var(--sky);
  }
  .pt.whistle,
  .sw.whistle {
    fill: var(--sun-deep);
    background: var(--sun-deep);
  }
  .cent path {
    stroke-width: 4;
    stroke-linecap: round;
  }
  .cent.clap path {
    stroke: var(--coral);
  }
  .cent.snap path {
    stroke: var(--sky);
  }
  .cent.whistle path {
    stroke: var(--sun-deep);
  }
  .test {
    fill: none;
    stroke-width: 3;
  }
  .test.ok {
    stroke: var(--mint);
  }
  .test.bad {
    stroke: var(--rose);
    stroke-dasharray: 4 3;
  }
  .ring {
    fill: none;
    stroke: var(--ink);
    stroke-width: 1.5;
  }
  .key {
    margin: 4px 0 0;
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .kk {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .sw {
    width: 11px;
    height: 11px;
    display: inline-block;
  }
  .sw.circle {
    border-radius: 50%;
  }
  .sw.tri {
    clip-path: polygon(50% 0, 100% 100%, 0 100%);
  }
  .plus {
    font-weight: 700;
    color: var(--ink);
  }
  .ring-k {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    border: 2.5px solid var(--mint);
    display: inline-block;
  }
  .ring-k.bad {
    border-color: var(--rose);
    border-style: dashed;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .pairs {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .pair,
  .tchip {
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-small);
    padding: 0 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .pair.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .pair.done:not(.on) {
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .res {
    font-weight: 700;
  }
  .trow {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .tiny {
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .tests {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
  }
  .tchip {
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 0;
    padding: 4px 8px;
    font-size: 12.5px;
    line-height: 1.25;
    text-align: left;
  }
  .tchip.ok {
    border-color: color-mix(in srgb, var(--mint) 70%, var(--line));
  }
  .tchip.bad {
    border-color: var(--rose);
    background: color-mix(in srgb, var(--rose) 10%, var(--surface));
  }
  .tchip.sel {
    box-shadow: 0 0 0 2px var(--primary);
  }
  .tp {
    font-weight: 700;
  }
  .feats {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink);
    min-height: 2.5em;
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

  /* iPad held upright: the map above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .ss {
      grid-template-columns: minmax(0, 1fr);
    }
    .ss > :first-child {
      justify-self: center;
    }
  }
</style>
