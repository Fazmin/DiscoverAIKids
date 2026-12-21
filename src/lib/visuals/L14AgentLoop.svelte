<!--
  Lab 14: the agent loop. A goal in the middle; plan → act (tool) → observe → decide
  around it, with a dot that travels the loop. Decorative; the dot stops with reduced motion.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();

  const CX = 200;
  const CY = 130;
  const R = 80;
  const NODES = [
    { label: 'Plan', icon: '🗺️', a: -90 },
    { label: 'Act', icon: '🧰', a: 0 },
    { label: 'Observe', icon: '👀', a: 90 },
    { label: 'Decide', icon: '🤔', a: 180 },
  ];
  const at = (deg: number, r = R) => ({ x: CX + r * Math.cos((deg * Math.PI) / 180), y: CY + r * Math.sin((deg * Math.PI) / 180) });
  /** A clockwise arc between two nodes, leaving room for the node circles. */
  function arc(a0: number, a1: number) {
    const p = at(a0 + 24);
    const q = at(a1 - 24);
    return `M ${p.x} ${p.y} A ${R} ${R} 0 0 1 ${q.x} ${q.y}`;
  }
</script>

<svg class={['loop', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="The agent loop: plan, act with a tool, observe the result, decide, and repeat until the goal is reached" style="--c: {color}">
  <defs>
    <marker id="l14-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" class="head" />
    </marker>
  </defs>
  {#each NODES as n, i}
    <path d={arc(n.a, NODES[(i + 1) % 4].a + (i === 3 ? 360 : 0))} class="arc" marker-end="url(#l14-head)" />
  {/each}
  <g class="spin">
    <circle cx={CX} cy={CY - R} r="7" class="dot" />
  </g>
  <circle cx={CX} cy={CY} r="40" class="goal" />
  <text x={CX} y={CY - 4} text-anchor="middle" class="emoji big">🎯</text>
  <text x={CX} y={CY + 22} text-anchor="middle" class="goal-label">Goal</text>
  {#each NODES as n}
    {const p = $derived(at(n.a))}
    <circle cx={p.x} cy={p.y} r="24" class="node" />
    <text x={p.x} y={p.y + 7} text-anchor="middle" class="emoji">{n.icon}</text>
    <text x={p.x + (n.a === 0 ? 34 : n.a === 180 ? -34 : 0)} y={p.y + (n.a === -90 ? -32 : n.a === 90 ? 44 : 5)} text-anchor={n.a === 0 ? 'start' : n.a === 180 ? 'end' : 'middle'} class="label">{n.label}</text>
  {/each}
</svg>

<style>
  .loop {
    width: 100%;
    max-width: 400px;
    height: auto;
    overflow: visible;
  }
  .arc {
    fill: none;
    stroke: color-mix(in srgb, var(--c) 60%, var(--ink-soft));
    stroke-width: 4;
    stroke-linecap: round;
  }
  .head {
    fill: color-mix(in srgb, var(--c) 60%, var(--ink-soft));
  }
  .node {
    fill: var(--surface);
    stroke: var(--c);
    stroke-width: 3;
  }
  .goal {
    fill: color-mix(in srgb, var(--c) 18%, var(--surface));
    stroke: color-mix(in srgb, var(--c) 70%, var(--ink));
    stroke-width: 3;
  }
  .emoji {
    font-family: var(--font-emoji);
    font-size: 22px;
  }
  .big {
    font-size: 30px;
  }
  .goal-label,
  .label {
    fill: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 15px;
  }
  .dot {
    fill: var(--sun);
    stroke: var(--surface);
    stroke-width: 2;
  }
  .spin {
    transform-box: view-box;
    transform-origin: 200px 130px;
    animation: l14-spin 6s linear infinite;
  }
  @keyframes l14-spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
