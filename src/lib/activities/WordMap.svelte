<!--
  Explore a simplified 2-D map of word meanings (hand-made for this lesson, clearly
  labelled). Select a word to see its nearest neighbours and their distances; colour
  the groups to see the clusters; find the words with two meanings that sit between
  groups; and see that "baby → grown-up" is one direction on the map.

  props: { open?: number (default 6), groups?: number (default 3), bridges?: number (default 1) }
  metrics: { opened, groups, bridges }   (bridges: two-meaning words found, of 3)
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import { GROUPS, PAIRS, WORDS, isBridge, nearest, word, type Group, type MapWord } from '$lib/sims/wordmap';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const need = { open: props.open ?? 6, groups: props.groups ?? 3, bridges: props.bridges ?? 1 };
  const MW = 660;
  const MH = 430;
  const M = 16;
  const totalBridges = WORDS.filter(isBridge).length;

  let selected = $state.raw<MapWord | null>(null);
  let opened = $state(new Set<string>());
  let colours = $state(false);
  let arrows = $state(false);
  let message = $state({ mood: 'talk', text: 'Select any word to see which words sit nearest to it on the map.' });

  const X = (x: number) => M + (x / 100) * (MW - 2 * M);
  const Y = (y: number) => M + ((100 - y) / 100) * (MH - 2 * M);
  const near = $derived(selected ? nearest(selected, 5) : []);
  const groupsSeen = $derived(new Set(WORDS.filter((w) => opened.has(w.w) && w.g).map((w) => w.g)));
  const bridgesFound = $derived(WORDS.filter((w) => opened.has(w.w) && isBridge(w)).length);
  const gname = (g: Group | null) => GROUPS.find((x) => x.id === g)?.name ?? 'between groups';

  let reported: Record<string, number> | null = null;
  function report() {
    const m = { opened: opened.size, groups: groupsSeen.size, bridges: bridgesFound };
    if (!reported && (m.opened < need.open || m.groups < need.groups || m.bridges < need.bridges)) return;
    if (!reported) sfx.fanfare();
    if (!reported || m.bridges > reported.bridges) {
      reported = m;
      oncomplete(m);
    }
  }

  function open(w: MapWord) {
    selected = w;
    const isNew = !opened.has(w.w);
    opened = new Set([...opened, w.w]);
    sfx.pop();
    const ns = nearest(w, 5);
    if (isBridge(w)) {
      const gs = [...new Set(ns.map((n) => n.word.g).filter(Boolean))].map((g) => gname(g as Group).toLowerCase());
      message = { mood: 'cheer', text: `Odd one out! “${w.w}” has two meanings (${w.meanings}), so it sits between ${gs.join(' and ')}.` };
      if (isNew) sfx.chime();
    } else {
      const same = ns.filter((n) => n.word.g === w.g).length;
      message = {
        mood: 'talk',
        text: `${same} of the 5 words nearest to “${w.w}” are also ${gname(w.g).toLowerCase()}. Similar meanings sit close together.`,
      };
      if (opened.size === 4 && !colours) message = { mood: 'think', text: `${message.text} Try “Colour the groups” to see every cluster.` };
    }
    report();
  }

  function toggleArrows() {
    arrows = !arrows;
    sfx.pop();
    if (arrows) message = { mood: 'think', text: 'All four arrows have the same length and direction. On this map, “grown-up” is a direction you can travel in.' };
  }

  const fmt = (d: number) => d.toFixed(1);
  /** About half a word pill's drawn width, so arrows start and end at its edge. */
  const half = (w: MapWord) => (w.w.length * 7.4 + 16) / 2;
  const order = [...WORDS].sort((a, b) => b.y - a.y || a.x - b.x);
</script>

<div class={['wm', { coloured: colours }]}>
  <div class="left">
    <div class="card mapcard">
      <!-- Never smaller: the words have to stay big enough to tap. -->
      <Fit min={1}>
        <div class="map" style="width: {MW}px; height: {MH}px">
          <p class="note">A simplified map made for this lesson, not a real AI's map</p>
          <svg class="lines" viewBox="0 0 {MW} {MH}" aria-hidden="true">
            <defs>
              <marker id="wm-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" class="arrowhead" />
              </marker>
            </defs>
            <text x={MW / 2} y={MH - 3} text-anchor="middle" class="axis">map dimension 1 →</text>
            <text x="10" y={MH / 2} text-anchor="middle" class="axis" transform="rotate(-90 10 {MH / 2})">map dimension 2 →</text>
            {#if selected}
              {#each near as n (n.word.w)}
                <line x1={X(selected.x)} y1={Y(selected.y)} x2={X(n.word.x)} y2={Y(n.word.y)} class="link" />
              {/each}
            {/if}
            {#if arrows}
              {#each PAIRS as [a, b] (a)}
                {const wa = $derived(word(a)!)}
                {const wb = $derived(word(b)!)}
                <line x1={X(wa.x) + half(wa) + 1} y1={Y(wa.y)} x2={X(wb.x) - half(wb) - 2} y2={Y(wb.y)} class="pair" marker-end="url(#wm-arrow)" />
              {/each}
            {/if}
          </svg>
          {#each order as w (w.w)}
            {const isNear = $derived(near.some((n) => n.word === w))}
            <button
              class={['word', w.g ? `g-${w.g}` : 'bridge', { on: selected === w, near: isNear, seen: opened.has(w.w) }]}
              data-word={w.w}
              style="left: {X(w.x)}px; top: {Y(w.y)}px"
              aria-pressed={selected === w}
              onclick={() => open(w)}>{w.w}</button
            >
          {/each}
        </div>
      </Fit>
    </div>
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>

  <div class="side">
    <div class="card panel">
      <p class="eyebrow">Selected word</p>
      {#if selected}
        <p class="sel"><b>{selected.w}</b> <span class="grp">{selected.g ? gname(selected.g) : 'two meanings'}</span></p>
        <table class="near">
          <caption class="visually-hidden">The 5 nearest words to {selected.w}</caption>
          <thead><tr><th scope="col">Nearest words</th><th scope="col">Group</th><th scope="col">Distance</th></tr></thead>
          <tbody>
            {#each near as n (n.word.w)}
              <tr><td>{n.word.w}</td><td class="g">{n.word.g ? gname(n.word.g) : '—'}</td><td class="mono">{fmt(n.d)}</td></tr>
            {/each}
          </tbody>
        </table>
      {:else}
        <p class="muted">None yet. Select a word on the map.</p>
      {/if}
    </div>

    <div class="card panel">
      <p class="eyebrow">Goals</p>
      <ul class="goals">
        <li class={{ ok: opened.size >= need.open }}><span aria-hidden="true">{opened.size >= need.open ? '✓' : '○'}</span> Open {need.open} words <span class="mono">({Math.min(opened.size, need.open)}/{need.open})</span></li>
        <li class={{ ok: groupsSeen.size >= need.groups }}><span aria-hidden="true">{groupsSeen.size >= need.groups ? '✓' : '○'}</span> …from {need.groups} different groups <span class="mono">({Math.min(groupsSeen.size, need.groups)}/{need.groups})</span></li>
        <li class={{ ok: bridgesFound >= need.bridges }}><span aria-hidden="true">{bridgesFound >= need.bridges ? '✓' : '○'}</span> Find an odd one out between two groups <span class="mono">({bridgesFound}/{totalBridges})</span></li>
      </ul>
      <label class="toggle"><input type="checkbox" class="colour-toggle" bind:checked={colours} /> Colour the groups</label>
      {#if colours}
        <ul class="legend" aria-label="Groups">
          {#each GROUPS as g (g.id)}<li><span class="sw g-{g.id}"></span>{g.name}</li>{/each}
          <li><span class="sw bridge"></span>Two meanings</li>
        </ul>
      {/if}
      <label class="toggle"><input type="checkbox" checked={arrows} onchange={toggleArrows} /> Show baby → grown-up arrows</label>
    </div>
  </div>
</div>

<style>
  .wm {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .left,
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .left {
    width: 676px;
  }
  .mapcard {
    padding: 6px;
  }
  .map {
    position: relative;
    background:
      linear-gradient(var(--line) 1px, transparent 1px) 0 0 / 66px 43px,
      linear-gradient(90deg, var(--line) 1px, transparent 1px) 0 0 / 66px 43px,
      var(--surface-2);
    border-radius: var(--radius-sm);
  }
  .lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .axis {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .link {
    stroke: var(--primary);
    stroke-width: 2;
    stroke-dasharray: 5 4;
  }
  .pair {
    stroke: var(--ink);
    stroke-width: 2.5;
  }
  .arrowhead {
    fill: var(--ink);
  }
  .word {
    position: absolute;
    transform: translate(-50%, -50%);
    height: 24px;
    padding: 0 7px;
    border-radius: var(--radius-pill);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
  }
  /* The pill is small to draw, but its hit area is 44 px tall. */
  .word::before {
    content: '';
    position: absolute;
    inset: -10px -2px;
  }
  .word.seen {
    font-weight: 700;
  }
  .word.near {
    border-color: var(--primary);
    border-width: 2px;
  }
  .word.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
    z-index: 2;
  }
  .coloured .word.g-animals,
  .sw.g-animals {
    background: color-mix(in srgb, var(--coral) 28%, var(--surface));
  }
  .coloured .word.g-food,
  .sw.g-food {
    background: color-mix(in srgb, var(--sun) 40%, var(--surface));
  }
  .coloured .word.g-vehicles,
  .sw.g-vehicles {
    background: color-mix(in srgb, var(--sky) 30%, var(--surface));
  }
  .coloured .word.g-feelings,
  .sw.g-feelings {
    background: color-mix(in srgb, var(--primary) 20%, var(--surface));
  }
  .coloured .word.g-sports,
  .sw.g-sports {
    background: color-mix(in srgb, var(--mint) 30%, var(--surface));
  }
  .coloured .word.bridge,
  .sw.bridge {
    border-style: dashed;
    border-color: var(--ink-soft);
  }
  .coloured .word.on {
    background: var(--primary);
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .eyebrow {
    margin: 0;
  }
  .sel {
    margin: 0;
    font-size: var(--fs-h3);
    display: flex;
    align-items: baseline;
    gap: 10px;
  }
  .grp {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .near {
    border-collapse: collapse;
    font-size: var(--fs-tiny);
  }
  .near th,
  .near td {
    text-align: left;
    padding: 2px 6px 2px 0;
    border-bottom: 2px solid var(--edge-soft);
  }
  .near thead th {
    font-size: 11px;
    color: var(--ink-soft);
    font-weight: 600;
  }
  .near .g {
    color: var(--ink-soft);
  }
  .muted {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .goals {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: var(--fs-tiny);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .goals li.ok {
    color: var(--mint-ink);
    font-weight: 700;
  }
  :global([data-theme='dark']) .goals li.ok {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 36px;
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .toggle input {
    width: 20px;
    height: 20px;
    accent-color: var(--primary);
  }
  .legend {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 3px 10px;
    font-size: 12px;
    color: var(--ink-soft);
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .sw {
    width: 14px;
    height: 12px;
    border-radius: 6px;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .note {
    position: absolute;
    top: 4px;
    left: 0;
    right: 0;
    margin: 0;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--ink-soft);
    pointer-events: none;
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

  /* iPad held upright: the map above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .wm {
      grid-template-columns: minmax(0, 1fr);
    }
    .wm > :first-child {
      justify-self: center;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .left {
      width: auto;
    }
  }
</style>
