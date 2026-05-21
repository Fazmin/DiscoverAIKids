<!--
  Lab 3 · "Everything is numbers": a tiny pixel picture, with one pixel zoomed in to
  show the three numbers (red, green, blue) a computer stores for it. Decorative.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();

  // An 8 × 8 smiley. 0 = background, 1 = face, 2 = features. The zoomed pixel is row 3, column 5.
  const ART = ['00111100', '01111110', '11211211', '11111111', '12111121', '11222211', '01111110', '00111100'];
  const S = 20;
  const X0 = 24;
  const Y0 = 50;
  const PICK = { r: 3, c: 5 };
</script>

<svg class={['pixel-numbers', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="A small pixel picture of a smiley face. One pixel is zoomed in: it is stored as three numbers, red 255, green 122, blue 89." style="--c: {color}">
  {#each ART as row, r (r)}
    {#each row.split('') as v, c (c)}
      <rect x={X0 + c * S} y={Y0 + r * S} width={S - 1} height={S - 1} rx="2" class={['px', `v${v}`, { pick: r === PICK.r && c === PICK.c }]} />
    {/each}
  {/each}
  <text x={X0 + 4 * S} y={Y0 - 14} text-anchor="middle" class="cap">8 × 8 = 64 pixels</text>

  <path d="M {X0 + (PICK.c + 1) * S} {Y0 + PICK.r * S + S / 2} C 220 {Y0 + PICK.r * S + S / 2}, 230 92, 254 92" class="lead" />
  <g transform="translate(254 56)">
    <rect width="136" height="150" rx="14" class="card" />
    <rect x="12" y="14" width="40" height="40" rx="6" class="swatch" />
    <text x="60" y="30" class="cap left">one pixel</text>
    <text x="60" y="46" class="cap left">is 3 numbers</text>
    <text x="16" y="82" class="num r">R 255</text>
    <text x="16" y="106" class="num g">G 122</text>
    <text x="16" y="130" class="num b">B  89</text>
  </g>
</svg>

<style>
  .pixel-numbers {
    width: 100%;
    max-width: 400px;
    height: auto;
  }
  .px.v0 {
    fill: var(--surface-2);
  }
  .px.v1 {
    fill: #ff7a59;
  }
  .px.v2 {
    fill: var(--ink);
  }
  .px.pick {
    stroke: var(--ink);
    stroke-width: 3;
    animation: blink 2.4s ease-in-out infinite;
  }
  .cap {
    font-family: var(--font-mono);
    font-size: 12px;
    fill: var(--ink-soft);
  }
  .cap.left {
    text-anchor: start;
    font-size: 11px;
  }
  .lead {
    fill: none;
    stroke: var(--ink-soft);
    stroke-width: 2;
    stroke-dasharray: 5 4;
  }
  .card {
    fill: var(--surface);
    stroke: color-mix(in srgb, var(--c) 60%, var(--line));
    stroke-width: 2;
  }
  .swatch {
    fill: #ff7a59;
    stroke: var(--ink);
    stroke-width: 2;
  }
  .num {
    font-family: var(--font-mono);
    font-size: 19px;
    font-weight: 700;
    fill: var(--ink);
    white-space: pre;
  }
  .num.r {
    fill: color-mix(in srgb, #e5484d 75%, var(--ink));
  }
  .num.g {
    fill: color-mix(in srgb, #2bb673 70%, var(--ink));
  }
  .num.b {
    fill: color-mix(in srgb, #3f7ee8 75%, var(--ink));
  }
  @keyframes blink {
    0%,
    100% {
      stroke-opacity: 1;
    }
    50% {
      stroke-opacity: 0.35;
    }
  }
</style>
