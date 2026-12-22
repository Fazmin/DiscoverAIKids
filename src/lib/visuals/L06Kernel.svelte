<!--
  Lab 6 "Convolution": a 3 × 3 kernel (−1 0 1 in each row, an "edge x" kernel) slides
  along the middle of a 5 × 5 grid of brightness numbers that has an up-and-down edge.
  Each stop fills one output number: 0 on the flat part, 21 where the edge is.
  Decorative; the animation stops on its last frame when motion is reduced.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();

  const INPUT = [1, 1, 1, 8, 8];
  const OUT = [0, 21, 21];
  const C = 30; // cell size
  const IX = 16; // input grid left
  const IY = 48; // input grid top
  const OX = 268; // output grid left
  const OY = 78;
</script>

<svg class={['kernel-visual', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="A 3 by 3 kernel slides across a grid of numbers and fills in an output grid" style="--c: {color}">
  <text x={IX + (5 * C) / 2} y="34" class="cap">input (brightness)</text>
  {#each [0, 1, 2, 3, 4] as r (r)}
    {#each INPUT as v, c (c)}
      <rect x={IX + c * C} y={IY + r * C} width={C - 2} height={C - 2} rx="4" class="cell" style="--v: {v / 9}" />
      <text x={IX + c * C + C / 2 - 1} y={IY + r * C + C / 2 + 4} class={['num', { dark: v < 5 }]}>{v}</text>
    {/each}
  {/each}
  <rect x={IX - 2} y={IY + C - 2} width={3 * C + 2} height={3 * C + 2} rx="6" class="window" />

  <text x="205" y="122" class="op">→</text>
  <g class="k">
    {#each [-1, 0, 1, -1, 0, 1, -1, 0, 1] as v, i (i)}
      <text x={189 + (i % 3) * 17} y={150 + Math.floor(i / 3) * 15} class="kn">{v}</text>
    {/each}
  </g>
  <text x="205" y="206" class="cap small">kernel</text>

  <text x={OX + (3 * C) / 2} y={OY - 14} class="cap">output</text>
  {#each [0, 1, 2] as r (r)}
    {#each OUT as v, c (c)}
      <rect x={OX + c * C} y={OY + r * C} width={C - 2} height={C - 2} rx="4" class={['ocell', `s${c}`, { live: r === 1, edge: v > 0 }]} />
      {#if r === 1}
        <text x={OX + c * C + C / 2 - 1} y={OY + r * C + C / 2 + 4} class="onum s{c}">{v}</text>
      {/if}
    {/each}
  {/each}
</svg>

<style>
  .kernel-visual {
    width: 100%;
    max-width: 400px;
    height: auto;
  }
  .cap {
    font-size: 13px;
    fill: var(--ink-soft);
    text-anchor: middle;
    font-family: var(--font-mono);
  }
  .cap.small {
    font-size: 11px;
  }
  .cell {
    fill: color-mix(in srgb, #ffffff calc(var(--v) * 100%), #1e2245);
    stroke: var(--line);
  }
  .num {
    font-size: 13px;
    text-anchor: middle;
    font-family: var(--font-mono);
    fill: #1e2245;
  }
  .num.dark {
    fill: #ffffff;
  }
  .window {
    fill: color-mix(in srgb, var(--c) 18%, transparent);
    stroke: var(--c);
    stroke-width: 3;
    animation: slide 6s steps(1, end) infinite;
  }
  .op {
    font-size: 26px;
    fill: var(--ink-soft);
    text-anchor: middle;
  }
  .kn {
    font-size: 11px;
    font-family: var(--font-mono);
    fill: var(--ink);
    text-anchor: middle;
  }
  .ocell {
    fill: var(--surface-2);
    stroke: var(--line);
  }
  .ocell.live.edge {
    fill: color-mix(in srgb, var(--c) 35%, var(--surface));
  }
  .onum {
    font-size: 13px;
    text-anchor: middle;
    font-family: var(--font-mono);
    fill: var(--ink);
    font-weight: 700;
  }
  /* Output cell n appears when the window reaches stop n (each stop lasts 2 s). */
  .live.s1,
  .onum.s1 {
    animation: show1 6s linear infinite;
  }
  .live.s2,
  .onum.s2 {
    animation: show2 6s linear infinite;
  }
  @keyframes slide {
    0% {
      transform: translateX(0);
    }
    33.33% {
      transform: translateX(30px);
    }
    66.66%,
    100% {
      transform: translateX(60px);
    }
  }
  @keyframes show1 {
    0%,
    33.32% {
      opacity: 0;
    }
    33.33%,
    100% {
      opacity: 1;
    }
  }
  @keyframes show2 {
    0%,
    66.65% {
      opacity: 0;
    }
    66.66%,
    100% {
      opacity: 1;
    }
  }
</style>
