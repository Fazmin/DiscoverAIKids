<!-- A badge as a round sticker (Explorers) or a starburst medal (Innovators). Unearned ones are pale outlines. -->
<script lang="ts">
  import { session } from '$lib/state/session.svelte';

  let { icon, color, size = 96, earned = true, label }: { icon: string; color: string; size?: number; earned?: boolean; label?: string } = $props();

  const uid = $props.id();
  const burst = $derived((session.profile?.tier ?? 1) === 2);
  // 16 points for the starburst, alternating outer and inner.
  const star = Array.from({ length: 32 }, (_, i) => {
    const r = i % 2 ? 40.5 : 47.5;
    const a = (i * Math.PI) / 16;
    return `${(50 + r * Math.sin(a)).toFixed(1)},${(50 - r * Math.cos(a)).toFixed(1)}`;
  }).join(' ');
  // Every other one of 12 rays.
  const rays = Array.from({ length: 6 }, (_, i) => {
    const p = (deg: number) => `${(50 + 60 * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(50 - 60 * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
    return `M50 50L${p(i * 60 + 10)}L${p(i * 60 + 40)}Z`;
  }).join('');
</script>

<span class={['badge', { locked: !earned }]} style="--c: {color}; --s: {size}px" role="img" aria-label={label ?? (earned ? 'Badge' : 'Badge not earned yet')}>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <clipPath id="disc-{uid}"><circle cx="50" cy="50" r="36.5" /></clipPath>
      <pattern id="dots-{uid}" width="5.4" height="5.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.7" cy="2.7" r="1.35" class="dot" /></pattern>
    </defs>
    {#if earned}
      {#if burst}<polygon points={star} class="cast" />{:else}<circle cx="50" cy="50" r="46" class="cast" />{/if}
    {/if}
    {#if burst}<polygon points={star} class="rim" />{:else}<circle cx="50" cy="50" r="46" class="rim" />{/if}
    <circle cx="50" cy="50" r="36.5" class="disc" />
    {#if earned}
      <g clip-path="url(#disc-{uid})">
        <path d={rays} class="ray" />
        <path d="M94 40V94H30Q82 88 94 40Z" fill="url(#dots-{uid})" />
      </g>
    {/if}
    <circle cx="50" cy="50" r="36.5" class="inner" />
  </svg>
  <span class="face emoji">{icon}</span>
</span>

<style>
  .badge {
    position: relative;
    display: inline-grid;
    place-items: center;
    width: var(--s);
    height: var(--s);
    flex: none;
    font-palette: normal;
  }
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .cast {
    fill: var(--drop);
    stroke: var(--drop);
    stroke-width: 2.6;
    stroke-linejoin: round;
    transform: translate(3px, 4px);
  }
  .rim {
    fill: #fff;
    stroke: var(--edge);
    stroke-width: 2.6;
    stroke-linejoin: round;
  }
  .disc {
    fill: color-mix(in srgb, var(--c) 58%, white);
  }
  .ray {
    fill: color-mix(in srgb, var(--c) 86%, white);
  }
  .dot {
    fill: rgb(27 24 56 / 0.22);
  }
  .inner {
    fill: none;
    stroke: #1b1838;
    stroke-width: 2;
  }
  .face {
    position: relative;
    font-size: calc(var(--s) * 0.46);
  }
  .locked .rim {
    fill: var(--surface-2);
    stroke: var(--ink-faint);
    stroke-width: 2.2;
    stroke-dasharray: 7 6;
  }
  .locked .disc {
    fill: var(--surface);
  }
  .locked .inner {
    stroke: none;
  }
  .locked .face {
    filter: grayscale(1) opacity(0.32);
  }
</style>
