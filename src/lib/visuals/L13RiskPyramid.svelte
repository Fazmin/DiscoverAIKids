<!--
  Lab 13: the EU AI Act's four risk levels as a pyramid, few banned uses at the top and
  most everyday AI at the bottom. Decorative; the levels settle in one by one.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();

  const LEVELS = [
    { label: 'Banned', icon: '🚫', tone: 'rose', y0: 18, y1: 70 },
    { label: 'High risk', icon: '⚠️', tone: 'sun', y0: 76, y1: 128 },
    { label: 'Must be labelled', icon: '🏷️', tone: 'sky', y0: 134, y1: 186 },
    { label: 'Minimal risk', icon: '✅', tone: 'mint', y0: 192, y1: 244 },
  ];
  const half = (y: number) => 34 + ((y - 18) / 226) * 150;
  const shape = (y0: number, y1: number) =>
    `M ${200 - half(y0)} ${y0} L ${200 + half(y0)} ${y0} L ${200 + half(y1)} ${y1} L ${200 - half(y1)} ${y1} Z`;
</script>

<svg class={['pyramid', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="A pyramid of AI risk levels: banned at the top, then high risk, must be labelled, and minimal risk at the bottom" style="--c: {color}">
  {#each LEVELS as l, i}
    <g class="level" style="animation-delay: {i * 140}ms">
      <path d={shape(l.y0, l.y1)} class={['band', l.tone]} />
      <text x="200" y={(l.y0 + l.y1) / 2 + 6} text-anchor="middle" class={['label', { small: i === 0 }]}>
        <tspan class="emoji">{l.icon}</tspan> {l.label}
      </text>
    </g>
  {/each}
</svg>

<style>
  .pyramid {
    width: 100%;
    max-width: 400px;
    height: auto;
    overflow: visible;
  }
  .band {
    stroke: var(--surface);
    stroke-width: 3;
  }
  .rose {
    fill: color-mix(in srgb, var(--rose) 45%, var(--surface));
  }
  .sun {
    fill: color-mix(in srgb, var(--sun) 50%, var(--surface));
  }
  .sky {
    fill: color-mix(in srgb, var(--sky) 40%, var(--surface));
  }
  .mint {
    fill: color-mix(in srgb, var(--mint) 40%, var(--surface));
  }
  .label {
    fill: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 17px;
  }
  .label.small {
    font-size: 14px;
  }
  .emoji {
    font-family: var(--font-emoji);
  }
  .level {
    transform-box: fill-box;
    transform-origin: center;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
</style>
