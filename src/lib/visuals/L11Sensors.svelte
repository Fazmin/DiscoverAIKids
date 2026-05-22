<!--
  Lab 11: a car seen from above with what each sensor covers: the camera's wide cone,
  radar's long narrow beam, and lidar's spinning all-round sweep. Decorative; the lidar
  sweep turns and radar pulses travel outwards (both stop with reduced motion).
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const uid = $props.id();
</script>

<svg class={['l11-sensors', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="A car seen from above. A camera cone, a long radar beam and a lidar circle show what each sensor covers." style="--c: {color}">
  <defs>
    <linearGradient id="sweep-{uid}" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" class="sweep-a" />
      <stop offset="1" class="sweep-b" />
    </linearGradient>
  </defs>
  <rect x="0" y="70" width="400" height="120" rx="10" class="road" />
  <line x1="0" x2="400" y1="130" y2="130" class="lane" />

  <!-- radar: long, narrow -->
  <path d="M124 130 L392 96 L392 164 Z" class="radar" />
  <path d="M 0 -9 A 14 14 0 0 1 0 9" class="pulse p1" />
  <path d="M 0 -9 A 14 14 0 0 1 0 9" class="pulse p2" />
  <!-- camera: wide, medium -->
  <path d="M124 130 L300 44 A 196 196 0 0 1 300 216 Z" class="camera" />
  <!-- lidar: all round -->
  <circle cx="98" cy="130" r="74" class="lidar" />
  <g class="sweep">
    <path d="M98 130 L172 130 A 74 74 0 0 0 150 78 Z" fill="url(#sweep-{uid})" />
  </g>

  <!-- car -->
  <rect x="68" y="112" width="58" height="36" rx="9" class="car" />
  <rect x="100" y="116" width="14" height="28" rx="4" class="glass" />
  <circle cx="98" cy="130" r="5" class="lidar-dot" />

  <g class="labels">
    <text x="300" y="38" class="lab cam">📷 Camera · colour, needs light</text>
    <text x="392" y="210" class="lab rad">📡 Radar · long range, any weather</text>
    <text x="8" y="236" class="lab lid">🔦 Lidar · 3-D points, day or night</text>
  </g>
</svg>

<style>
  .l11-sensors {
    width: 100%;
    max-width: 400px;
    height: auto;
    overflow: visible;
  }
  .road {
    fill: color-mix(in srgb, var(--ink) 12%, var(--surface-2));
  }
  .lane {
    stroke: var(--surface);
    stroke-width: 3;
    stroke-dasharray: 18 14;
  }
  .radar {
    fill: color-mix(in srgb, var(--sun) 28%, transparent);
    stroke: var(--sun-deep);
    stroke-width: 1.5;
  }
  .camera {
    fill: color-mix(in srgb, var(--sky) 22%, transparent);
    stroke: var(--sky);
    stroke-width: 1.5;
  }
  .lidar {
    fill: color-mix(in srgb, var(--mint) 14%, transparent);
    stroke: var(--mint);
    stroke-width: 1.5;
    stroke-dasharray: 4 4;
  }
  .sweep-a {
    stop-color: var(--mint);
    stop-opacity: 0.1;
  }
  .sweep-b {
    stop-color: var(--mint);
    stop-opacity: 0.65;
  }
  .sweep {
    transform-box: view-box;
    transform-origin: 98px 130px;
    animation: spin 3s linear infinite;
  }
  .pulse {
    fill: none;
    stroke: var(--sun-deep);
    stroke-width: 3;
    stroke-linecap: round;
    opacity: 0;
    animation: pulse 2.4s linear infinite;
  }
  .pulse.p2 {
    animation-delay: 1.2s;
  }
  .car {
    fill: var(--c);
    stroke: color-mix(in srgb, var(--c) 55%, var(--ink));
    stroke-width: 2;
  }
  .glass {
    fill: color-mix(in srgb, var(--sky) 55%, var(--ink));
  }
  .lidar-dot {
    fill: var(--mint);
    stroke: var(--surface);
    stroke-width: 2;
  }
  .lab {
    font-size: 13px;
    font-weight: 600;
    fill: var(--ink);
  }
  .cam {
    text-anchor: middle;
  }
  .rad {
    text-anchor: end;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  @keyframes pulse {
    0% {
      opacity: 0.9;
      transform: translate(140px, 130px);
    }
    100% {
      opacity: 0;
      transform: translate(385px, 130px) scale(2.2);
    }
  }
</style>
