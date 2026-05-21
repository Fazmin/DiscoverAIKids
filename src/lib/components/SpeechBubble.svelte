<script lang="ts">
  import type { Snippet } from 'svelte';
  let { tail = 'left', delay = 0, children }: { tail?: 'left' | 'bottom' | 'none'; delay?: number; children: Snippet } = $props();
</script>

<div class="bubble tail-{tail}" style="animation-delay: {delay}ms">
  {@render children()}
</div>

<style>
  .bubble {
    position: relative;
    background: var(--surface);
    color: var(--ink);
    border-radius: var(--radius);
    padding: 18px 24px;
    box-shadow: var(--shadow);
    font-family: var(--font-heading);
    font-size: calc(var(--fs-body) * 1.05);
    font-weight: 500;
    line-height: 1.35;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  :global([data-tier='2']) .bubble {
    font-family: var(--font-body);
    font-weight: 400;
    font-size: var(--fs-body);
    border: 1px solid var(--line);
    box-shadow: var(--shadow-sm);
  }
  .tail-left::before {
    content: '';
    position: absolute;
    left: -12px;
    top: 26px;
    border: 12px solid transparent;
    border-left: 0;
    border-right-color: var(--surface);
    filter: drop-shadow(-2px 2px 2px rgb(var(--shadow-color) / 0.05));
  }
  .tail-bottom::before {
    content: '';
    position: absolute;
    left: calc(50% - 12px);
    bottom: -12px;
    border: 12px solid transparent;
    border-bottom: 0;
    border-top-color: var(--surface);
  }
</style>
