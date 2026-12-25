<!--
  Bias Audit (Lab 13). A toy model picks students for a pretend after-school robotics
  club. It learned from past picks, which favoured Hillside. The student audits the
  results by neighbourhood (bars: pick rate, and qualified students missed), finds the
  group that is missed more and the input acting as a proxy, then tries three fixes:
  rebalance the training data, remove the proxy input, and change the threshold (one
  for everyone, or one per neighbourhood). Four live checks show that fairness
  definitions conflict: no setting ticks every box. Done once all three fixes are tried.

  props: { seed?: number }
  metrics: { fixesTried, missGapStart, missGapBest, gapClosed, bestChecks }
    missGap… = gap in percentage points between the neighbourhoods' "qualified but missed"
    rates (best = smallest while the club is filled); gapClosed = 1 once that gap is ≤ 5
    with the club filled; bestChecks = most of the four checks met at once (never 4).
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import {
    GROUPS,
    MIN_PICKS,
    PLACES,
    TOLERANCE,
    allSetups,
    audit,
    checks,
    checksMet,
    fillPlaces,
    key,
    kitShare,
    makeData,
    missGap,
    pickGap,
    qualifiedShare,
    type Feature,
    type Fix,
  } from '$lib/sims/audit';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const data = makeData(props.seed ?? 7);
  const setups = allSetups(data);
  const kits = kitShare(data.test);
  const ready = qualifiedShare(data.test);
  const start = setups['00'];
  const startT = fillPlaces(start.scores);
  const startAudit = audit(data.test, start.scores, [startT, startT]);
  const gapStart = missGap(startAudit);

  type Phase = 'group' | 'proxy' | 'fix';
  type Tried = 'rebalance' | 'dropKit' | 'threshold';

  let phase = $state<Phase>('group');
  let fix = $state<Fix>({ rebalance: false, dropKit: false });
  let separate = $state(false);
  let thresholds = $state<[number, number]>([startT, startT]);
  let tried = $state(new Set<Tried>());
  let wrong = $state<string | null>(null);
  let message = $state({
    mood: 'think',
    text: 'This model picked 140 of 400 applicants for the club. Audit it: compare the bars for the two neighbourhoods.',
  });

  let reported = '';
  let bestGap = gapStart;
  let bestChecks = 0;

  const setup = $derived(setups[key(fix)]);
  const result = $derived(audit(data.test, setup.scores, thresholds));
  const check = $derived(checks(result, thresholds));
  const weights = $derived(setup.model.weights);
  const maxWeight = Math.max(...Object.values(setups).flatMap((s) => Object.values(s.model.weights).map(Math.abs)));

  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const FEATURE_NAMES: Record<Feature, string> = { puzzle: 'Puzzle score', teacher: 'Teacher rating', kit: 'Robotics kit at home' };

  /** Keeps the best numbers; reports once all three fixes are tried (and again if a badge-worthy number improves). Returns true the first time. */
  function record() {
    const c = checks(result, thresholds);
    bestChecks = Math.max(bestChecks, checksMet(c));
    if (c.fits) bestGap = Math.min(bestGap, missGap(result));
    if (tried.size < 3) return false;
    const gapClosed = bestGap <= TOLERANCE ? 1 : 0;
    const sig = `${gapClosed}:${bestChecks}`;
    if (sig === reported) return false;
    const first = reported === '';
    reported = sig;
    oncomplete({ fixesTried: 3, missGapStart: gapStart, missGapBest: bestGap, gapClosed, bestChecks });
    if (first) sfx.fanfare();
    return first;
  }

  function finishLine() {
    return 'You’ve tried all three fixes. Notice that no setting ticks every box: fairness has several definitions, and here they pull in different directions. People have to choose.';
  }

  // ---------------------------------------------------------------- audit questions

  function pickGroup(g: 0 | 1) {
    if (g === 1) {
      sfx.chime();
      wrong = null;
      phase = 'proxy';
      const r = startAudit.groups;
      message = {
        mood: 'talk',
        text: `Yes: ${pct(r[1].missRate)} of qualified Riverside students were missed, against ${pct(r[0].missRate)} in Hillside. But the model never sees neighbourhood. So how did it happen?`,
      };
    } else {
      sfx.soft();
      wrong = `g${g}`;
      message = { mood: 'think', text: 'Look at the “qualified but missed” bars. Whose qualified students are left out more often?' };
    }
  }

  function pickProxy(f: Feature) {
    if (f === 'kit') {
      sfx.chime();
      wrong = null;
      phase = 'fix';
      message = {
        mood: 'talk',
        text: `Right: ${pct(kits[0])} of Hillside applicants had a kit, but only ${pct(kits[1])} of Riverside. The model leans on it, so it acts as a proxy for neighbourhood. Now try the three fixes.`,
      };
    } else {
      sfx.soft();
      wrong = f;
      message = {
        mood: 'think',
        text: `${FEATURE_NAMES[f]} gets some weight, but it measures skill. Which input has a big weight and also differs a lot between the neighbourhoods?`,
      };
    }
  }

  // ---------------------------------------------------------------- fixes

  function toggle(which: 'rebalance' | 'dropKit') {
    const before = setups[key(fix)].model.weights.kit;
    fix = { ...fix, [which]: !fix[which] };
    if (!separate) {
      const t = fillPlaces(setups[key(fix)].scores);
      thresholds = [t, t];
    }
    tried = new Set([...tried, which]);
    sfx.pop();
    const g = missGap(result);
    const p = result.groups;
    if (record()) {
      message = { mood: 'cheer', text: finishLine() };
      return;
    }
    if (which === 'rebalance') {
      message = fix.rebalance
        ? {
            mood: 'talk',
            text: fix.dropKit
              ? `Rebalanced too. Without the kit input, this changes little: the gap in missed students is ${g} points.`
              : `Rebalanced: past picks now count equally for both neighbourhoods. The kit weight fell from ${before.toFixed(1)} to ${weights.kit.toFixed(1)}, and the gap in missed students is now ${g} points. Better, but not fixed.`,
          }
        : { mood: 'think', text: `Back to the original training data. The gap in missed students is ${g} points.` };
    } else {
      message = fix.dropKit
        ? {
            mood: 'talk',
            text: `Without the kit input, the gap in missed qualified students is ${g} points. But pick rates still differ: ${pct(p[0].pickRate)} against ${pct(p[1].pickRate)}. Why might that be?`,
          }
        : { mood: 'think', text: `The kit input is back, and so is a gap of ${g} points in missed students.` };
    }
  }

  function slide(g: 0 | 1 | 'both', value: number) {
    const v = Math.round(value);
    thresholds = g === 'both' ? [v, v] : g === 0 ? [v, thresholds[1]] : [thresholds[0], v];
    tried = new Set([...tried, 'threshold']);
    if (record()) {
      message = { mood: 'cheer', text: finishLine() };
      return;
    }
    const n = result.picked;
    const room = n > PLACES ? ` That’s ${n - PLACES} more than the club has room for.` : n < MIN_PICKS ? ' The club would have empty places.' : '';
    message = {
      mood: room ? 'oops' : 'talk',
      text: `${n} picked for ${PLACES} places.${room} Hillside ${pct(result.groups[0].pickRate)} picked, Riverside ${pct(result.groups[1].pickRate)}.`,
    };
  }

  function toggleSeparate() {
    separate = !separate;
    if (!separate) {
      const t = fillPlaces(setup.scores);
      thresholds = [t, t];
    }
    tried = new Set([...tried, 'threshold']);
    sfx.pop();
    if (record()) {
      message = { mood: 'cheer', text: finishLine() };
      return;
    }
    message = separate
      ? {
          mood: 'think',
          text: 'Now each neighbourhood can have its own threshold. That can even out pick rates, but then the rule depends on where you live. Some people call that fairer; others call it less fair.',
        }
      : { mood: 'talk', text: 'One threshold for everyone again, set to fill the club.' };
  }

  const ROWS = [
    { k: 'equalPicks', icon: '⚖️', label: 'Equal pick rates', detail: () => `gap ${pickGap(result)} pts` },
    { k: 'equalMisses', icon: '🎯', label: 'Qualified students missed equally often', detail: () => `gap ${missGap(result)} pts` },
    { k: 'sameRule', icon: '📏', label: 'Same rule for everyone', detail: () => (thresholds[0] === thresholds[1] ? 'one threshold' : 'two thresholds') },
    { k: 'fits', icon: '🪑', label: `Fills the club (${MIN_PICKS}–${PLACES})`, detail: () => `${result.picked} picked` },
  ] as const;
</script>

<div class={['audit', `tier-${tier}`]}>
  <section class="chart card" aria-label="Audit results by neighbourhood">
    <div class="chart-head">
      <p class="eyebrow">Picked for the club</p>
      <span class="pretend chip">Toy model · pretend students</span>
    </div>
    {#each [0, 1] as g}
      {const r = $derived(result.groups[g])}
      <div class="bar-row">
        <span class="name">{GROUPS[g]}</span>
        <span class="track"><span class={['fill', `g${g}`]} style="width: {r.pickRate * 100}%"></span></span>
        <span class="mono val">{pct(r.pickRate)}</span>
      </div>
    {/each}
    <p class="eyebrow">Qualified but missed</p>
    {#each [0, 1] as g}
      {const r = $derived(result.groups[g])}
      <div class="bar-row">
        <span class="name">{GROUPS[g]}</span>
        <span class="track"><span class={['fill', 'miss', `g${g}`]} style="width: {r.missRate * 100}%"></span></span>
        <span class="mono val">{pct(r.missRate)}</span>
      </div>
    {/each}
    <p class="note">Missed: {result.groups[0].missed} of {result.groups[0].qualified} qualified in Hillside · {result.groups[1].missed} of {result.groups[1].qualified} in Riverside</p>

    <p class="eyebrow">What the model weighs <span class="sub">(learned from past picks)</span></p>
    {#each Object.keys(FEATURE_NAMES) as f}
      {const feat = $derived(f as Feature)}
      {const off = $derived(feat === 'kit' && fix.dropKit)}
      <div class={['bar-row', 'weight', { off }]}>
        <span class="name">{FEATURE_NAMES[feat]}</span>
        <span class="track"><span class="fill w" style="width: {off ? 0 : (Math.abs(weights[feat]) / maxWeight) * 100}%"></span></span>
        <span class="mono val">{off ? 'removed' : weights[feat].toFixed(1)}</span>
      </div>
    {/each}

    <div class="facts">
      <span><span class="k">Kit at home</span> <span class="mono">H {pct(kits[0])} · R {pct(kits[1])}</span></span>
      <span><span class="k">Truly qualified</span> <span class="mono">H {pct(ready[0])} · R {pct(ready[1])}</span></span>
      <span><span class="k">Right about who’s qualified</span> <span class="mono">{pct(result.rightAboutQualified)}</span></span>
      <span><span class="k">Matches past picks</span> <span class="mono">{pct(result.matchesPast)}</span></span>
    </div>
  </section>

  <div class="side">
    <section class="card panel">
      {#if phase === 'group'}
        <p class="eyebrow">Step 1 of 3 · Find the skew</p>
        <p class="q">Whose qualified students does the model miss more often?</p>
        <div class="choices">
          {#each [0, 1] as g}
            <button class={['choice', 'audit-group', { wrong: wrong === `g${g}` }]} data-group={g} onclick={() => pickGroup(g as 0 | 1)}>{GROUPS[g]}</button>
          {/each}
        </div>
      {:else if phase === 'proxy'}
        <p class="eyebrow">Step 2 of 3 · Find the proxy</p>
        <p class="q">The model never sees neighbourhood. Which input is standing in for it?</p>
        <div class="choices col">
          {#each Object.keys(FEATURE_NAMES) as f}
            <button class={['choice', 'audit-proxy', { wrong: wrong === f }]} data-feature={f} onclick={() => pickProxy(f as Feature)}>{FEATURE_NAMES[f as Feature]}</button>
          {/each}
        </div>
      {:else}
        <p class="eyebrow">Step 3 of 3 · Try the fixes <span class="mono tried">{tried.size}/3 tried</span></p>
        <div class="fixes">
          <button class={['fix-toggle', { on: fix.rebalance }]} data-fix="rebalance" role="switch" aria-checked={fix.rebalance} onclick={() => toggle('rebalance')}>
            <span class="sw" aria-hidden="true"></span>
            <span><b>Rebalance training data</b><small>Equal weight for both</small></span>
          </button>
          <button class={['fix-toggle', { on: fix.dropKit }]} data-fix="dropKit" role="switch" aria-checked={fix.dropKit} onclick={() => toggle('dropKit')}>
            <span class="sw" aria-hidden="true"></span>
            <span><b>Remove the kit input</b><small>Retrain without the proxy</small></span>
          </button>
        </div>
        {#if !separate}
          <label class="slider">
            <span>Score needed <span class="mono">{thresholds[0]}</span></span>
            <input type="range" min="0" max="100" step="1" value={thresholds[0]} class="t-both" aria-label="Score needed to be picked" oninput={(e) => slide('both', +e.currentTarget.value)} />
          </label>
        {:else}
          {#each [0, 1] as g}
            <label class="slider">
              <span>{GROUPS[g]} <span class="mono">{thresholds[g]}</span></span>
              <input type="range" min="0" max="100" step="1" value={thresholds[g]} class="t-{g}" aria-label="Score needed in {GROUPS[g]}" oninput={(e) => slide(g as 0 | 1, +e.currentTarget.value)} />
            </label>
          {/each}
        {/if}
        <button class={['fix-toggle', 'small', { on: separate }]} data-fix="separate" role="switch" aria-checked={separate} onclick={toggleSeparate}>
          <span class="sw" aria-hidden="true"></span>
          <span><b>A different threshold for each neighbourhood</b></span>
        </button>
      {/if}
    </section>

    {#if phase === 'fix'}
      <section class="card panel checks" aria-label="Fairness checks">
        {#each ROWS as row}
          {const ok = $derived(check[row.k])}
          <div class={['check', { ok }]}>
            <span class="mark" aria-hidden="true">{ok ? '✓' : '✗'}</span>
            <span class="emoji" aria-hidden="true">{row.icon}</span>
            <span class="label">{row.label}<span class="visually-hidden">: {ok ? 'yes' : 'no'}</span></span>
            <span class="mono detail">{row.detail()}</span>
          </div>
        {/each}
      </section>
    {/if}

    <div class="say" aria-live="polite">
      <Bit size={54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p>{message.text}</p>
    </div>
  </div>
</div>

<style>
  .audit {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .chart {
    padding: 14px 18px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .chart-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .eyebrow {
    margin: 6px 0 0;
  }
  .chart-head .eyebrow {
    margin: 0;
  }
  .sub {
    text-transform: none;
    letter-spacing: 0;
    color: var(--ink-faint);
  }
  .pretend {
    font-size: var(--fs-tiny);
    padding: 2px 10px;
  }
  .bar-row {
    display: grid;
    grid-template-columns: 9.5em minmax(0, 1fr) 4.6em;
    align-items: center;
    gap: 10px;
    font-size: var(--fs-small);
  }
  .track {
    height: 18px;
    border-radius: 6px;
    background: var(--surface-2);
    overflow: hidden;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: 5px;
    transition: width var(--dur) var(--ease-out);
  }
  .fill.g0 {
    background: var(--sky);
  }
  .fill.g1 {
    background: var(--sun);
  }
  .fill.miss.g0 {
    background: repeating-linear-gradient(135deg, var(--sky) 0 6px, color-mix(in srgb, var(--sky) 70%, var(--surface)) 6px 10px);
  }
  .fill.miss.g1 {
    background: repeating-linear-gradient(135deg, var(--sun) 0 6px, color-mix(in srgb, var(--sun) 70%, var(--surface)) 6px 10px);
  }
  .fill.w {
    background: color-mix(in srgb, var(--accent) 80%, var(--ink));
  }
  .weight.off .name {
    text-decoration: line-through;
    color: var(--ink-faint);
  }
  .val {
    text-align: right;
    font-weight: 700;
  }
  .weight .val {
    font-weight: 600;
    color: var(--ink-soft);
  }
  .note {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .facts {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 2px solid var(--edge-soft);
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 14px;
    font-size: var(--fs-tiny);
  }
  .facts > span {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }
  .facts .k {
    color: var(--ink-soft);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .panel {
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .panel .eyebrow {
    margin: 0;
    display: flex;
    justify-content: space-between;
  }
  .tried {
    color: var(--ink-soft);
  }
  .q {
    margin: 0;
    font-family: var(--font-heading);
    font-size: calc(var(--fs-body) * 1.02);
  }
  .choices {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .choices.col {
    flex-direction: column;
  }
  .choice {
    min-height: 46px;
    padding: 0 18px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
    text-align: left;
  }
  .choice:hover {
    border-color: var(--primary);
  }
  .choice.wrong {
    animation: wiggle var(--dur-slow) var(--ease-out);
    border-color: var(--rose);
  }
  .fixes {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .fix-toggle {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 52px;
    padding: 6px 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    text-align: left;
    cursor: pointer;
  }
  .fix-toggle.small {
    min-height: 44px;
  }
  .fix-toggle b {
    display: block;
    font-weight: 600;
    line-height: 1.2;
  }
  .fix-toggle small {
    display: block;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .fix-toggle.on {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .sw {
    flex: none;
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: var(--line);
    position: relative;
    transition: background var(--dur-fast);
  }
  .sw::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--surface);
    box-shadow: var(--pop-sm);
    transition: transform var(--dur-fast) var(--ease-out);
  }
  .on .sw {
    background: var(--primary);
  }
  .on .sw::after {
    transform: translateX(14px);
  }
  .slider {
    display: grid;
    grid-template-columns: 9em minmax(0, 1fr);
    align-items: center;
    gap: 10px;
    font-size: var(--fs-small);
  }
  .slider input {
    width: 100%;
    height: 44px;
    accent-color: var(--primary);
    margin: 0;
  }
  .checks {
    gap: 2px;
    padding: 8px 14px;
  }
  .check {
    display: grid;
    grid-template-columns: 1.3em 1.6em minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px;
    font-size: var(--fs-small);
    min-height: 26px;
    color: var(--ink-soft);
  }
  .check.ok {
    color: var(--ink);
  }
  .mark {
    font-weight: 800;
    color: var(--amber-ink);
  }
  .check.ok .mark {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .detail {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .say {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .say p {
    margin: 4px 0 0;
    font-size: var(--fs-small);
    line-height: 1.45;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .fixes {
      grid-template-columns: minmax(0, 1fr);
    }
    .slider {
      grid-template-columns: minmax(0, 1fr);
    }
    .bar-row {
      grid-template-columns: 6.5em minmax(0, 1fr) 4em;
    }
  }
</style>
