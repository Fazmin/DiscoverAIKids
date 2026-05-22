<!--
  Lab 5 · Layers: inputs feed a hidden layer, which feeds the output. Signals flow
  gently from left to right along the connections. Decorative.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();

  const L = [
    { x: 60, ys: [95, 165], label: 'inputs' },
    { x: 200, ys: [50, 103, 157, 210], label: 'hidden layer' },
    { x: 340, ys: [130], label: 'output' },
  ];
  const edges = [0, 1].flatMap((k) => L[k].ys.flatMap((y1) => L[k + 1].ys.map((y2) => ({ x1: L[k].x, y1, x2: L[k + 1].x, y2, k }))));
</script>

<svg class={['layers', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="A neural network: 2 inputs connect to 4 hidden neurons, which connect to 1 output." style="--c: {color}">
  {#each edges as e, i (i)}
    <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} class="edge" />
    <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} class="pulse" style="animation-delay: {e.k * 0.9 + (i % 4) * 0.12}s" />
  {/each}
  {#each L as layer, k (k)}
    {#each layer.ys as y, j (j)}
      <circle cx={layer.x} cy={y} r={k === 1 ? 17 : 19} class={['node', `k${k}`]} />
    {/each}
    <text x={layer.x} y="250" text-anchor="middle" class="label">{layer.label}</text>
  {/each}
  <text x="60" y="100" text-anchor="middle" class="sym">x₁</text>
  <text x="60" y="170" text-anchor="middle" class="sym">x₂</text>
  <text x="340" y="135" text-anchor="middle" class="sym">ŷ</text>
</svg>

<style>
  .layers {
    width: 100%;
    max-width: 400px;
    height: auto;
  }
  .edge {
    stroke: color-mix(in srgb, var(--c) 35%, var(--line));
    stroke-width: 2.5;
  }
  .pulse {
    stroke: var(--c);
    stroke-width: 3.5;
    stroke-linecap: round;
    stroke-dasharray: 14 400;
    stroke-dashoffset: 14;
    animation: flow 2.6s linear infinite;
  }
  .node {
    fill: var(--surface);
    stroke: var(--ink-soft);
    stroke-width: 3;
  }
  .node.k1 {
    fill: color-mix(in srgb, var(--c) 22%, var(--surface));
    stroke: var(--c);
  }
  .node.k2 {
    stroke: var(--c);
    stroke-width: 4;
  }
  .label {
    font-family: var(--font-mono);
    font-size: 13px;
    fill: var(--ink-soft);
  }
  .sym {
    font-family: var(--font-mono);
    font-size: 15px;
    font-weight: 700;
    fill: var(--ink);
  }
  @keyframes flow {
    from {
      stroke-dashoffset: 14;
    }
    to {
      stroke-dashoffset: -170;
    }
  }
</style>
