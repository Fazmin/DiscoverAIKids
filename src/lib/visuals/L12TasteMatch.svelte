<!--
  Lab 12: cosine similarity as an angle. Two viewers' like/dislike scores become arrows;
  a small angle between them means similar taste (cosine near +1), opposite arrows mean
  opposite taste (−1). Decorative; the second arrow sways gently (stops with reduced motion).
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
</script>

<svg class={['l12-taste', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="Two viewers' ratings drawn as arrows. A small angle between them means similar taste." style="--c: {color}">
  <!-- the ratings -->
  <g class="table">
    <text x="18" y="40" class="h">Likes (5★ → +2)</text>
    <text x="18" y="70" class="who a">Ana</text>
    <text x="72" y="70" class="score">+2 🚀</text>
    <text x="122" y="70" class="score">−1 😂</text>
    <text x="18" y="100" class="who b">Ben</text>
    <text x="72" y="100" class="score">+2 🚀</text>
    <text x="122" y="100" class="score">−2 😂</text>
    <text x="18" y="130" class="who c">Chloe</text>
    <text x="72" y="130" class="score">−2 🚀</text>
    <text x="122" y="130" class="score">+2 😂</text>
  </g>

  <!-- the arrows: x = sci-fi score, y = comedy score (up), 30 px per point -->
  <g transform="translate(290 120)">
    <line x1="-100" x2="100" y1="0" y2="0" class="axis" />
    <line x1="0" x2="0" y1="-100" y2="100" class="axis" />
    <text x="100" y="-6" class="ax" text-anchor="end">🚀 sci-fi →</text>
    <text x="6" y="-88" class="ax">😂 comedy ↑</text>
    <path d="M 35.8 17.9 A 40 40 0 0 1 28.3 28.3" class="arc" />
    <line x1="0" y1="0" x2="60" y2="30" class="arrow a" />
    <g class="sway">
      <line x1="0" y1="0" x2="60" y2="60" class="arrow b" />
    </g>
    <line x1="0" y1="0" x2="-60" y2="-60" class="arrow c" />
    <text x="66" y="34" class="tag">Ana</text>
    <text x="50" y="80" class="tag">Ben</text>
    <text x="-92" y="-66" class="tag">Chloe</text>
  </g>
  <text x="18" y="172" class="note">similarity = cosine of the angle</text>
  <text x="18" y="194" class="note small">Ana &amp; Ben: small angle → +0.95</text>
  <text x="18" y="214" class="note small">Ben &amp; Chloe: opposite → −1</text>
  <text x="18" y="234" class="note small">+1 same · 0 unrelated · −1 opposite</text>
</svg>

<style>
  .l12-taste {
    width: 100%;
    max-width: 400px;
    height: auto;
    overflow: visible;
  }
  .h {
    font-size: 12px;
    font-weight: 700;
    fill: var(--ink-soft);
  }
  .who {
    font-size: 14px;
    font-weight: 700;
  }
  .who.a {
    fill: var(--c);
  }
  .who.b {
    fill: var(--primary);
  }
  .who.c {
    fill: var(--coral);
  }
  .score {
    font-family: var(--font-mono);
    font-size: 13px;
    fill: var(--ink);
  }
  .axis {
    stroke: var(--line);
    stroke-width: 2;
  }
  .ax {
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .arrow {
    stroke-width: 5;
    stroke-linecap: round;
  }
  .arrow.a {
    stroke: var(--c);
  }
  .arrow.b {
    stroke: var(--primary);
  }
  .arrow.c {
    stroke: var(--coral);
  }
  .arc {
    fill: none;
    stroke: var(--ink-soft);
    stroke-width: 2;
  }
  .sway {
    animation: sway 4s ease-in-out infinite;
    transform-origin: 0 0;
  }
  .tag {
    font-size: 11px;
    fill: var(--ink);
  }
  .note {
    font-family: var(--font-mono);
    font-size: 13px;
    fill: var(--ink);
  }
  .note.small {
    font-size: 11px;
    fill: var(--ink-soft);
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
