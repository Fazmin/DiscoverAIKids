<!-- Inked comic buttons that press down into the page. Rounder for Explorers, sharper for Innovators. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { to } from '$lib/nav';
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
  <a class={[`btn ${variant} ${size} ${klass}`, { wide }]} href={to(href)}>{@render children()}</a>
{:else}
  <button class={[`btn ${variant} ${size} ${klass}`, { wide }]} type="button" {...rest}>{@render children()}</button>
{/if}

<style>
  .btn {
    position: relative;
    --b-bg: var(--primary);
    --b-fg: var(--primary-ink);
    --b-base: color-mix(in srgb, var(--b-bg) 62%, #1b1838);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    min-height: var(--target);
    padding: 0 1.25em;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-pill);
    background: var(--b-bg);
    color: var(--b-fg);
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    letter-spacing: 0.015em;
    font-size: calc(var(--fs-body) * var(--b-scale, 1));
    line-height: 1;
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
    box-shadow: 0 4px 0 var(--b-base);
    transition:
      transform var(--dur-fast) var(--ease-out),
      box-shadow var(--dur-fast) var(--ease-out),
      filter var(--dur-fast);
  }
  /* The button moves under the pointer when it's hovered and pressed. This area doesn't:
     without it, a pointer on the edge makes the button flicker, or lose the click. */
  .btn::after {
    content: '';
    position: absolute;
    --move: 0px;
    inset: calc(0px - var(--w-line) - var(--move)) calc(0px - var(--w-line)) calc(var(--move) - var(--w-line) - 4px);
  }
  .btn:hover:not(:disabled)::after {
    --move: -1px;
  }
  .btn:active:not(:disabled)::after {
    --move: 3px;
  }
  .btn:hover:not(:disabled) {
    filter: brightness(1.06);
    transform: translateY(-1px);
    box-shadow: 0 5px 0 var(--b-base);
  }
  .btn:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 var(--b-base);
  }
  .btn > :global(svg) {
    flex: none; /* an icon keeps its size when the words wrap */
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
    --b-base: var(--edge-quiet);
  }
  .ghost {
    --b-bg: transparent;
    --b-fg: var(--ink-soft);
    border-color: transparent;
    box-shadow: none !important;
  }
  .ghost:hover:not(:disabled) {
    background: var(--surface-2);
    filter: none;
  }
  .success {
    --b-bg: var(--mint);
    --b-fg: var(--mint-ink);
  }
  .sun {
    --b-bg: var(--sun);
    --b-fg: #3a2a00;
  }
  .sm {
    min-height: calc(var(--target) * 0.72);
    font-size: calc(var(--fs-small) * var(--b-scale, 1));
    padding: 0 0.95em;
  }
  .lg {
    min-height: calc(var(--target) * 1.15);
    font-size: calc(var(--fs-body) * 1.1 * var(--b-scale, 1));
    padding: 0 1.6em;
  }

  /* The Innovators' title face is narrow, so it is set a little larger. */
  :global([data-tier='2']) .btn {
    --b-scale: 1.16;
    border-radius: var(--radius-sm);
  }
  :global([data-tier='2']) .btn.ghost {
    --b-scale: 1.1;
  }
</style>
