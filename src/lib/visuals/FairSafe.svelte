<!--
  The "Fair and safe?" moment that recurs across Worlds: a balance scale (is it fair?)
  beside a shield with a check (is it safe?). Decorative; gently sways.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
</script>

<svg class={['fair-safe', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="A balance scale and a safety shield" style="--c: {color}">
  <!-- scale -->
  <g class="scale">
    <rect x="112" y="70" width="12" height="138" rx="6" class="post" />
    <rect x="72" y="204" width="92" height="16" rx="8" class="post" />
    <g class="beam">
      <rect x="40" y="62" width="156" height="12" rx="6" class="post" />
      <circle cx="118" cy="68" r="11" class="pin" />
      <path d="M52 74 L34 128 M52 74 L70 128" class="string" />
      <path d="M184 74 L166 128 M184 74 L202 128" class="string" />
      <path d="M26 128 h52 a26 14 0 0 1 -52 0z" class="pan" />
      <path d="M158 128 h52 a26 14 0 0 1 -52 0z" class="pan" />
      <text x="52" y="122" class="pan-emoji">🍎</text>
      <text x="184" y="122" class="pan-emoji">🍌</text>
    </g>
  </g>
  <!-- shield -->
  <g class="shield">
    <path d="M300 52 l62 22 v52 c0 42 -28 70 -62 84 c-34 -14 -62 -42 -62 -84 v-52z" class="shield-body" />
    <path d="M300 70 l46 16 v40 c0 31 -20 52 -46 63 c-26 -11 -46 -32 -46 -63 v-40z" class="shield-face" />
    <path d="M276 128 l17 18 l34 -38" class="tick" />
  </g>
</svg>

<style>
  .fair-safe {
    width: 100%;
    max-width: 400px;
    height: auto;
    overflow: visible;
  }
  .post {
    fill: color-mix(in srgb, var(--c) 70%, #1e2245);
  }
  .pin {
    fill: var(--sun);
  }
  .string {
    stroke: color-mix(in srgb, var(--c) 55%, var(--ink-soft));
    stroke-width: 3;
    fill: none;
  }
  .pan {
    fill: color-mix(in srgb, var(--c) 35%, var(--surface));
    stroke: color-mix(in srgb, var(--c) 70%, #1e2245);
    stroke-width: 3;
  }
  .pan-emoji {
    font-size: 26px;
    text-anchor: middle;
    font-family: var(--font-emoji, sans-serif);
  }
  .beam {
    transform-box: view-box;
    transform-origin: 118px 68px;
    animation: sway 4s ease-in-out infinite;
  }
  .shield-body {
    fill: var(--mint);
  }
  .shield-face {
    fill: color-mix(in srgb, var(--mint) 25%, var(--surface));
  }
  .tick {
    fill: none;
    stroke: var(--mint);
    stroke-width: 12;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .shield {
    transform-box: fill-box;
    transform-origin: center;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  @keyframes sway {
    0%,
    100% {
      transform: rotate(-4deg);
    }
    50% {
      transform: rotate(4deg);
    }
  }
</style>
