<!-- Tier 2: one Lab as a node in the skill tree. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import type { ModuleCard } from '$lib/api/types';
  import Icon from './Icon.svelte';
  import Stars from './Stars.svelte';

  let { m, current = false }: { m: ModuleCard; current?: boolean } = $props();

  const open = $derived(m.status !== 'locked' && m.status !== 'soon');
  const ratio = $derived(m.lessonsTotal ? m.lessonsDone / m.lessonsTotal : 0);
  const label = $derived(
    {
      soon: 'In development',
      locked: 'Locked',
      available: 'Ready to start',
      inProgress: `${m.lessonsDone} of ${m.lessonsTotal} lessons`,
      completed: 'Lessons done · quiz next',
      mastered: 'Mastered',
    }[m.status],
  );
  const code = $derived(m.kind === 'capstone' ? 'CAPSTONE' : `LAB ${String(m.number).padStart(2, '0')}`);
</script>

<button
  class={[`lab status-${m.status}`, { current }]}
  style="--c: {m.color}"
  disabled={!open}
  onclick={() => goto(`/module/${m.id}`)}
>
  <span class="art panel-art">
    <span class="code">{code}</span>
    {#if ratio > 0}
      <svg class={['ring', { full: ratio >= 1 }]} viewBox="0 0 36 36" aria-hidden="true">
        {#if ratio >= 1}
          <path d="M10.5 18.5l5 5 10-11" />
        {:else}
          <circle cx="18" cy="18" r="11" class="track" />
          <circle cx="18" cy="18" r="11" class="fill" style="stroke-dasharray: {ratio * 69.1} 69.1" />
        {/if}
      </svg>
    {/if}
    <span class="icon emoji sticker" aria-hidden="true">{m.icon}</span>
  </span>
  <span class="words">
    <span class="title">{m.title}</span>
    <span class="sub">{m.subtitle}</span>
    <span class="status">
      {#if m.status === 'locked'}<Icon name="lock" size={15} />{/if}
      {#if m.status === 'mastered'}<Stars value={m.quizBestStars} size={15} />{/if}
      {label}
    </span>
  </span>
</button>

<style>
  .lab {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-height: 262px;
    padding: 0;
    text-align: left;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: inherit;
    cursor: pointer;
    overflow: hidden;
    transition:
      transform var(--dur) var(--ease-out),
      box-shadow var(--dur);
  }
  .lab:hover:not(:disabled) {
    transform: translate(-3px, -4px);
    box-shadow: var(--shadow-lg);
  }
  .lab:disabled {
    cursor: default;
  }
  .current {
    outline: 4px solid var(--sun);
    outline-offset: 2px;
  }
  .art {
    display: grid;
    place-items: center;
    flex: none;
    height: 116px;
    border-radius: 0;
  }
  .code {
    position: absolute;
    left: 0;
    top: 0;
    padding: 4px 11px 5px 10px;
    border-bottom-right-radius: 10px;
    background: var(--sun);
    color: #1b1838;
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: calc(var(--fs-small) * 1.02);
    line-height: 1;
    letter-spacing: 0.02em;
  }
  .ring {
    position: absolute;
    right: 8px;
    top: 8px;
    width: 28px;
    height: 28px;
    border: 1.5px solid #1b1838;
    border-radius: 50%;
    background: #fff;
  }
  .ring.full {
    background: #2ecc7a;
  }
  .ring path {
    fill: none;
    stroke: #06281a;
    stroke-width: 4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .ring circle {
    fill: none;
    stroke-width: 6;
    transform: rotate(-90deg);
    transform-origin: center;
  }
  .track {
    stroke: rgb(27 24 56 / 0.16);
  }
  .fill {
    stroke: color-mix(in srgb, var(--c) 78%, #1b1838);
    transition: stroke-dasharray var(--dur-slow) var(--ease-out);
  }
  .icon {
    padding: 0.14em 0.06em;
    margin: -0.14em -0.06em;
    font-size: 78px;
    transform: rotate(-4deg);
    transition: transform var(--dur) var(--ease-spring);
  }
  .lab:hover:not(:disabled) .icon {
    transform: rotate(4deg) scale(1.1);
  }
  .words {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 5px;
    padding: 12px 15px 13px;
  }
  .title {
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: calc(var(--fs-body) * 1.22);
    letter-spacing: var(--display-spacing);
    line-height: 1.08;
  }
  .sub {
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
    line-height: 1.35;
  }
  .status {
    margin-top: auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding-top: 8px;
    font-size: var(--fs-tiny);
    font-weight: 700;
    color: color-mix(in srgb, var(--c) var(--text-keep), var(--text-mix));
  }
  .status-soon,
  .status-locked {
    background: var(--surface-2);
    box-shadow: none;
  }
  .status-soon .art,
  .status-locked .art {
    --ray-a: var(--surface-2);
    --ray-b: var(--line);
  }
  .status-soon .code,
  .status-locked .code {
    background: var(--surface);
    color: var(--ink-soft);
  }
  .status-soon .icon,
  .status-locked .icon {
    filter: grayscale(1) opacity(0.45);
  }
  .status-soon .title,
  .status-locked .title,
  .status-soon .status,
  .status-locked .status {
    color: var(--ink-faint);
  }
</style>
