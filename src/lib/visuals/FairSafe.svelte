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
    <path d="M70 226Q70 204 92 204H144Q166 204 166 226Z" class="gold" />
    <rect x="110" y="70" width="16" height="136" rx="6" class="post" />
    <g class="beam">
      <path d="M48 76L26 130M48 76L74 130M188 76L166 130M188 76L212 130" class="string" />
      <text x="50" y="132" class="pan-emoji">🍎</text>
      <text x="189" y="132" class="pan-emoji">🍌</text>
      <path d="M18 130H82Q78 158 50 158T18 130Z" class="gold" />
      <path d="M157 130H221Q217 158 189 158T157 130Z" class="gold" />
      <rect x="34" y="60" width="168" height="16" rx="8" class="post" />
      <circle cx="118" cy="66" r="14" class="gold" />
    </g>
  </g>
  <!-- shield -->
  <g class="shield">
    <path d="M308 48L374 70V126Q374 180 308 214Q242 180 242 126V70Z" class="cast" />
    <path d="M304 42L370 64V120Q370 174 304 208Q238 174 238 120V64Z" class="shield-body" />
    <path d="M304 62L352 78V120Q352 160 304 187Z" class="shield-shade" />
    <path d="M304 62L352 78V120Q352 160 304 187Q256 160 256 120V78Z" class="shield-line" />
    <path d="M280 122L298 141L332 100" class="tick-ink" />
    <path d="M280 122L298 141L332 100" class="tick" />
  </g>
</svg>

<style>
  .fair-safe {
    width: 100%;
    max-width: 420px;
    height: auto;
    overflow: visible;
    stroke-linejoin: round;
    stroke-linecap: round;
    font-palette: normal;
  }
  .post,
  .gold,
  .shield-body {
    stroke: #1b1838;
    stroke-width: 5;
  }
  .post {
    fill: #c3c0dd;
  }
  .gold {
    fill: #ffb52e;
  }
  .string {
    stroke: #1b1838;
    stroke-width: 3.5;
    fill: none;
  }
  .pan-emoji {
    font-size: 44px;
    text-anchor: middle;
    font-family: var(--font-emoji);
  }
  .beam {
    transform-box: view-box;
    transform-origin: 118px 68px;
    animation: sway 4s ease-in-out infinite;
  }
  .cast {
    fill: rgb(27 24 56 / 0.28);
    stroke: rgb(27 24 56 / 0.28);
    stroke-width: 5;
    transform: translate(3px, 4px);
  }
  .shield-body {
    fill: #2ecc7a;
  }
  .shield-shade {
    fill: rgb(27 24 56 / 0.16);
  }
  .shield-line {
    fill: none;
    stroke: #1b1838;
    stroke-width: 3;
  }
  .tick,
  .tick-ink {
    fill: none;
    stroke: #1b1838;
    stroke-width: 24;
  }
  .tick {
    stroke: #fff;
    stroke-width: 13;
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
