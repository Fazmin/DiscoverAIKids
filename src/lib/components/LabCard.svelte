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
  aria-label="{code}: {m.title}. {label}"
>
  <span class="row">
    <span class="code mono">{code}</span>
    <svg class="ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="15" class="track" />
      {#if ratio > 0}<circle cx="18" cy="18" r="15" class="fill" style="stroke-dasharray: {ratio * 94.2} 94.2" />{/if}
    </svg>
  </span>
  <span class="icon emoji">{m.icon}</span>
  <span class="title">{m.title}</span>
  <span class="sub">{m.subtitle}</span>
  <span class="status">
    {#if m.status === 'locked'}<Icon name="lock" size={15} />{/if}
    {#if m.status === 'mastered'}<Stars value={m.quizBestStars} size={15} />{/if}
    {label}
  </span>
</button>

<style>
  .lab {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    width: 100%;
    min-height: 210px;
    padding: 16px 18px 16px;
    text-align: left;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    color: inherit;
    cursor: pointer;
    overflow: hidden;
    transition:
      transform var(--dur) var(--ease-out),
      border-color var(--dur),
      box-shadow var(--dur);
  }
  .lab::before {
    content: '';
    position: absolute;
    inset: 0 0 auto 0;
    height: 4px;
    background: var(--c);
  }
  .lab:hover:not(:disabled) {
    transform: translateY(-3px);
    border-color: color-mix(in srgb, var(--c) 60%, var(--line));
    box-shadow: 0 10px 28px rgb(var(--shadow-color) / 0.12);
  }
  .lab:disabled {
    cursor: default;
  }
  .current {
    border-color: var(--c);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 25%, transparent);
  }
  .row {
    display: flex;
    width: 100%;
    justify-content: space-between;
    align-items: center;
  }
  .code {
    font-size: var(--fs-tiny);
    letter-spacing: 0.08em;
    color: var(--ink-soft);
  }
  .ring {
    width: 28px;
    height: 28px;
    transform: rotate(-90deg);
  }
  .ring circle {
    fill: none;
    stroke-width: 4;
  }
  .track {
    stroke: var(--surface-2);
  }
  .fill {
    stroke: var(--c);
    stroke-linecap: round;
    transition: stroke-dasharray var(--dur-slow) var(--ease-out);
  }
  .icon {
    font-size: 34px;
    margin: 4px 0 2px;
  }
  .title {
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: calc(var(--fs-body) * 1.02);
    line-height: 1.2;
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
    color: color-mix(in srgb, var(--c) 75%, var(--ink));
  }
  :global([data-theme='dark']) .status {
    color: color-mix(in srgb, var(--c) 60%, white);
  }
  .status-soon,
  .status-locked {
    background: var(--surface-2);
  }
  .status-soon .icon,
  .status-locked .icon {
    filter: grayscale(1) opacity(0.5);
  }
  .status-soon .title,
  .status-locked .title,
  .status-soon .status,
  .status-locked .status {
    color: var(--ink-faint);
  }
  .status-soon::before,
  .status-locked::before {
    background: var(--line);
  }
</style>
