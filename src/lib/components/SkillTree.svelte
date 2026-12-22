<!--
  The Innovator skill tree: core Labs 1–5 across the top, the electives branching from
  Lab 5, then core Labs 13–16 and the capstone. Nodes light up as Labs are mastered.
-->
<script lang="ts">
  import { goto } from '$app/navigation';
  import type { ModuleCard } from '$lib/api/types';

  let { modules, compact = false }: { modules: ModuleCard[]; compact?: boolean } = $props();

  const W = 1000;
  const H = 330;
  const byNum = $derived(new Map(modules.map((m) => [m.number, m])));

  // Fixed layout by Lab number (17 = capstone).
  const pos: Record<number, { x: number; y: number }> = {};
  [1, 2, 3, 4, 5].forEach((n, i) => (pos[n] = { x: 70 + i * 140, y: 60 }));
  [6, 7, 8, 9, 10, 11, 12].forEach((n, i) => (pos[n] = { x: 120 + i * 125, y: 165 }));
  [13, 14, 15, 16, 17].forEach((n, i) => (pos[n] = { x: 300 + i * 150, y: 275 }));

  // Electives hang off Lab 5; the capstone also needs three of them (said in the caption,
  // not drawn, to keep the tree readable).
  const edges: [number, number, 'core' | 'elective'][] = [
    [1, 2, 'core'], [2, 3, 'core'], [3, 4, 'core'], [4, 5, 'core'],
    ...[6, 7, 8, 9, 10, 11, 12].map((n) => [5, n, 'elective'] as [number, number, 'elective']),
    [5, 13, 'core'], [13, 14, 'core'], [14, 15, 'core'], [15, 16, 'core'], [16, 17, 'core'],
  ];

  const lit = (n: number) => byNum.get(n)?.status === 'mastered';
  const label = (m: ModuleCard) => (m.kind === 'capstone' ? 'Capstone' : `Lab ${String(m.number).padStart(2, '0')}`);
  const mastered = $derived(modules.filter((m) => m.status === 'mastered').length);
  const electives = $derived(modules.filter((m) => m.kind === 'elective' && m.status === 'mastered').length);

  function open(m: ModuleCard) {
    if (m.status === 'locked' || m.status === 'soon') return;
    void goto(`/module/${m.id}`);
  }
</script>

<figure class={['tree', { compact }]}>
  <svg viewBox="0 0 {W} {H}" role="group" aria-label="Skill tree: {mastered} of {modules.length} Labs mastered, {electives} electives">
    {#each edges as [a, b, kind] (`${a}-${b}`)}
      {#if pos[a] && pos[b] && byNum.has(a) && byNum.has(b)}
        <line x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y} class={['edge', kind, { on: lit(a) && (lit(b) || byNum.get(b)?.status !== 'locked') }]} />
      {/if}
    {/each}
    {#each modules as m (m.id)}
      {#if pos[m.number]}
        {const p = $derived(pos[m.number])}
        <g
          class={['node', `s-${m.status}`, m.kind]}
          transform="translate({p.x} {p.y})"
          style="--c: {m.color}"
          role="link"
          tabindex={m.status === 'locked' || m.status === 'soon' ? -1 : 0}
          aria-label="{label(m)}: {m.title} ({m.status})"
          onclick={() => open(m)}
          onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && open(m)}
        >
          <circle r={m.kind === 'capstone' ? 30 : 24} class="disc" />
          {#if m.status === 'inProgress' || m.status === 'completed'}
            <circle r={m.kind === 'capstone' ? 30 : 24} class="ring" pathLength="1" stroke-dasharray="{m.status === 'completed' ? 1 : Math.max(0.12, m.lessonsDone / Math.max(1, m.lessonsTotal))} 1" />
          {/if}
          <text class="icon" y="10">{m.icon}</text>
          {#if !compact}<text class="num" y={m.kind === 'capstone' ? 48 : 42}>{label(m)}</text>{/if}
        </g>
      {/if}
    {/each}
  </svg>
  {#if !compact}
    <figcaption>
      <span><b class="mono">{mastered}</b> of {modules.length} mastered</span>
      <span><b class="mono">{electives}</b> electives (3 needed for the capstone)</span>
      <span class="key"><i class="k-lit"></i> mastered <i class="k-ring"></i> in progress <i class="k-open"></i> open <i class="k-locked"></i> locked</span>
    </figcaption>
  {/if}
</figure>

<style>
  .tree {
    margin: 0;
    padding: 12px 16px;
    border-radius: var(--radius);
    background:
      radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--ink) 10%, transparent) 1px, transparent 0) 0 0 / 18px 18px,
      var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    box-shadow: var(--shadow-sm);
  }
  svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
  }
  .edge {
    stroke: var(--ink-faint);
    stroke-width: 4;
  }
  .edge.elective {
    stroke-dasharray: 1 8;
    stroke-linecap: round;
  }
  .edge.on {
    stroke: var(--edge);
  }
  .node {
    cursor: pointer;
    outline: none;
  }
  .node.s-locked,
  .node.s-soon {
    cursor: default;
  }
  .disc {
    fill: var(--surface-2);
    stroke: var(--ink-faint);
    stroke-width: 3;
    transition: fill var(--dur);
  }
  .s-available .disc {
    stroke: var(--c);
    fill: var(--surface);
  }
  .s-inProgress .disc,
  .s-completed .disc {
    fill: color-mix(in srgb, var(--c) 22%, var(--surface));
    stroke: var(--edge);
  }
  .s-mastered .disc {
    fill: color-mix(in srgb, var(--c) 78%, white);
    stroke: var(--edge);
  }
  .s-soon .disc {
    stroke-dasharray: 4 4;
  }
  .ring {
    fill: none;
    stroke: var(--c);
    stroke-width: 5;
    transform: rotate(-90deg);
  }
  .node:focus-visible .disc,
  .node:hover .disc {
    stroke: var(--primary);
    stroke-width: 4;
  }
  .icon {
    text-anchor: middle;
    font-size: 30px;
    font-family: var(--font-emoji, sans-serif);
  }
  .s-locked .icon,
  .s-soon .icon {
    opacity: 0.35;
    filter: grayscale(1);
  }
  .num {
    text-anchor: middle;
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: 14px;
    fill: var(--ink-soft);
  }
  figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 22px;
    margin-top: 8px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .key {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .key i {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .k-lit {
    background: var(--primary);
    border-color: var(--primary) !important;
  }
  .k-ring {
    border-color: var(--primary) !important;
    border-right-color: var(--line) !important;
  }
  .k-open {
    border-color: var(--mint) !important;
  }
  .k-locked {
    background: var(--surface-2);
  }
</style>
