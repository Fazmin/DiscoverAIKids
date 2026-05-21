<!-- Chunky, tactile buttons for Explorers; flat, crisp ones for Innovators (same component). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  type Props = {
    variant?: 'primary' | 'secondary' | 'ghost' | 'success' | 'sun';
    size?: 'sm' | 'md' | 'lg';
    href?: string;
    wide?: boolean;
    children: Snippet;
  } & HTMLButtonAttributes;

  let { variant = 'primary', size = 'md', href, wide = false, children, class: klass = '', ...rest }: Props = $props();
</script>

{#if href}
  <a class={[`btn ${variant} ${size} ${klass}`, { wide }]} {href}>{@render children()}</a>
{:else}
  <button class={[`btn ${variant} ${size} ${klass}`, { wide }]} type="button" {...rest}>{@render children()}</button>
{/if}

<style>
  .btn {
    --b-bg: var(--primary);
    --b-fg: var(--primary-ink);
    --b-edge: var(--primary-deep);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    min-height: var(--target);
    padding: 0 1.25em;
    border: none;
    border-radius: var(--radius-pill);
    background: var(--b-bg);
    color: var(--b-fg);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
    line-height: 1;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
    box-shadow: 0 5px 0 var(--b-edge);
    transition:
      transform var(--dur-fast) var(--ease-out),
      box-shadow var(--dur-fast) var(--ease-out),
      filter var(--dur-fast);
  }
  .btn:hover:not(:disabled) {
    filter: brightness(1.06);
    transform: translateY(-1px);
    box-shadow: 0 6px 0 var(--b-edge);
  }
  .btn:active:not(:disabled) {
    transform: translateY(4px);
    box-shadow: 0 1px 0 var(--b-edge);
  }
  .btn:focus-visible {
    outline: 4px solid color-mix(in srgb, var(--primary) 75%, transparent);
    outline-offset: 3px;
  }
  .btn:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
  .wide {
    width: 100%;
  }
  .secondary {
    --b-bg: var(--surface);
    --b-fg: var(--ink);
    --b-edge: var(--line);
    outline: 2px solid var(--line);
    outline-offset: -2px;
  }
  .ghost {
    --b-bg: transparent;
    --b-fg: var(--ink-soft);
    --b-edge: transparent;
    box-shadow: none !important;
  }
  .ghost:hover:not(:disabled) {
    background: var(--surface-2);
    filter: none;
  }
  .success {
    --b-bg: var(--mint);
    --b-fg: var(--mint-ink);
    --b-edge: color-mix(in srgb, var(--mint) 65%, black);
  }
  .sun {
    --b-bg: var(--sun);
    --b-fg: #3a2a00;
    --b-edge: var(--sun-deep);
  }
  .sm {
    min-height: calc(var(--target) * 0.72);
    font-size: var(--fs-small);
    padding: 0 0.95em;
  }
  .lg {
    min-height: calc(var(--target) * 1.15);
    font-size: calc(var(--fs-body) * 1.08);
    padding: 0 1.6em;
  }

  :global([data-tier='2']) .btn {
    border-radius: var(--radius-sm);
    font-weight: 500;
    box-shadow: none;
  }
  :global([data-tier='2']) .btn:hover:not(:disabled) {
    box-shadow: none;
    transform: none;
  }
  :global([data-tier='2']) .btn:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: none;
  }
</style>
