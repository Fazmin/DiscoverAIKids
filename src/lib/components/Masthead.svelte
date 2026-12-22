<!-- The app's name lettered like a comic's cover title: inked, offset and dotted. -->
<script lang="ts">
  let { width = 560 }: { width?: number } = $props();
  const uid = $props.id();
</script>

<svg class="masthead" viewBox="0 0 640 132" {width} role="img" aria-label="Discover AI">
  <defs>
    <pattern id="mast-{uid}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4.5" cy="4.5" r="2.3" fill="#ff7a3d" /></pattern>
    <linearGradient id="fade-{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="#000" /><stop offset="0.95" stop-color="#fff" /></linearGradient>
    <mask id="mask-{uid}"><rect width="640" height="132" fill="url(#fade-{uid})" /></mask>
  </defs>
  <g class="word" transform="rotate(-2.5 320 66)">
    <text x="16" y="98" class="cast">Discover</text>
    <text x="16" y="98" class="face sun">Discover</text>
    <text x="16" y="98" fill="url(#mast-{uid})" mask="url(#mask-{uid})">Discover</text>
  </g>
  <g class="tag" transform="translate(530 62) rotate(7)">
    <path d="M-84 6L-100 -22L-68 -22L-70 -50L-40 -38L-22 -60L-4 -40L26 -56L30 -32L64 -38L56 -12L92 -2L64 14L78 42L44 36L34 60L10 44L-14 62L-28 42L-60 54L-60 32L-92 34Z" class="burst-cast" />
    <path d="M-84 6L-100 -22L-68 -22L-70 -50L-40 -38L-22 -60L-4 -40L26 -56L30 -32L64 -38L56 -12L92 -2L64 14L78 42L44 36L34 60L10 44L-14 62L-28 42L-60 54L-60 32L-92 34Z" class="burst" />
    <text x="-4" y="25" text-anchor="middle" class="ai">AI</text>
  </g>
</svg>

<style>
  .masthead {
    max-width: 100%;
    height: auto;
    overflow: visible;
  }
  text {
    font: 104px 'Lilita One', system-ui, sans-serif;
    letter-spacing: 0.01em;
  }
  .cast {
    fill: #1b1838;
    stroke: #1b1838;
    stroke-width: 11;
    stroke-linejoin: round;
    transform: translate(4px, 6px);
  }
  .face {
    stroke: #1b1838;
    stroke-width: 11;
    stroke-linejoin: round;
    paint-order: stroke;
  }
  .sun {
    fill: #ffd93b;
  }
  .burst {
    fill: #ff4b4b;
    stroke: #1b1838;
    stroke-width: 4.5;
    stroke-linejoin: round;
  }
  .burst-cast {
    fill: #1b1838;
    transform: translate(4px, 5px);
  }
  .ai {
    font-size: 78px;
    fill: #fff;
    stroke: #1b1838;
    stroke-width: 9;
    stroke-linejoin: round;
    paint-order: stroke;
  }
</style>
