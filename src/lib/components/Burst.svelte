<!-- A comic sound effect ("Ta-da!") in a spiky burst. Decorative: screen readers skip it. -->
<script lang="ts">
  let { text, size = 200, tilt = -7, color = '#ff4b4b', delay = 0 }: { text: string; size?: number; tilt?: number; color?: string; delay?: number } = $props();
</script>

<svg class="burst" viewBox="0 0 230 120" width={size} aria-hidden="true" style="--tilt: {tilt}deg; animation-delay: {delay}ms">
  <path d="M20 62 4 40 34 38 30 14 60 26 76 4 96 24 124 6 134 26 166 8 168 32 202 22 192 46 226 54 198 68 214 94 180 88 172 112 144 96 118 116 102 96 70 112 64 92 28 102 36 78Z" class="cast" />
  <path d="M20 62 4 40 34 38 30 14 60 26 76 4 96 24 124 6 134 26 166 8 168 32 202 22 192 46 226 54 198 68 214 94 180 88 172 112 144 96 118 116 102 96 70 112 64 92 28 102 36 78Z" class="shape" />
  <text x="114" y="78" text-anchor="middle" fill={color} textLength={text.length > 8 ? 158 : undefined} lengthAdjust="spacingAndGlyphs">{text}</text>
</svg>

<style>
  .burst {
    overflow: visible;
    height: auto;
    pointer-events: none;
    transform: rotate(var(--tilt));
    animation: boom 0.55s var(--ease-spring) both;
  }
  .cast {
    fill: #1b1838;
    transform: translate(4px, 5px);
  }
  .shape {
    fill: #fff;
    stroke: #1b1838;
    stroke-width: 3.5;
    stroke-linejoin: round;
  }
  text {
    font: 48px var(--font-sfx);
    letter-spacing: 0.03em;
    stroke: #1b1838;
    stroke-width: 6.5;
    stroke-linejoin: round;
    paint-order: stroke;
  }
  :global([data-font='easy']) text {
    font-size: 34px;
    font-weight: 700;
  }
  @keyframes boom {
    from {
      opacity: 0;
      transform: rotate(calc(var(--tilt) * -2)) scale(0.2);
    }
  }
</style>
