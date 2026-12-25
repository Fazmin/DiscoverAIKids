<!--
  The frame every "try it" picture shares: a white panel for the drawing, a row of controls
  a child can press, and one line that says what just happened. See docs/ART.md.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    tier,
    color,
    label,
    note = '',
    children,
    controls,
  }: { tier: number; color: string; label: string; note?: string; children: Snippet; controls?: Snippet } = $props();
</script>

<div class="figure tier-{tier}" style="--c: {color}" role="group" aria-label={label}>
  <div class="pic">{@render children()}</div>
  {#if controls}<div class="controls">{@render controls()}</div>{/if}
  <p class="note" aria-live="polite">{note}</p>
</div>

<style>
  .figure {
    --c-ink: color-mix(in srgb, var(--c) var(--text-keep), var(--text-mix));
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    max-width: 430px;
    min-width: 0;
  }
  .pic {
    padding: 14px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .note {
    display: grid;
    place-items: center;
    min-height: 2.7em;
    margin: 0;
    color: var(--ink);
    font-size: var(--fs-small);
    line-height: 1.35;
    text-align: center;
    text-wrap: balance;
  }
  .tier-1 .note {
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: calc(var(--fs-small) * 1.08);
  }

  /* What the drawings and controls inside share. */
  .figure :global {
    svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    button {
      min-height: min(var(--target), 54px);
      padding: 6px 16px;
      border: var(--w-line) solid var(--edge);
      border-radius: var(--radius);
      background: var(--surface);
      color: var(--ink);
      font-family: var(--font-heading);
      font-weight: 600;
      font-size: var(--fs-small);
      line-height: 1.15;
      cursor: pointer;
      transition: transform var(--dur-fast) var(--ease-out);
    }
    button:hover:not(:disabled) {
      transform: translateY(-2px);
    }
    button:active:not(:disabled) {
      transform: translateY(1px);
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button[aria-pressed='true'],
    button[aria-checked='true'] {
      background: var(--primary);
      border-color: var(--primary);
      color: var(--primary-ink);
    }
    button.main {
      background: var(--sun);
      border-color: #1b1838;
      color: #1b1838;
    }
    label {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      font-size: var(--fs-small);
      font-weight: 600;
    }
    label > span {
      min-width: 8.6em;
    }
    input[type='range'] {
      flex: 1;
      min-width: 0;
      min-height: 34px;
      accent-color: var(--primary);
    }
    b.num {
      font-family: var(--font-mono);
    }
    .t {
      fill: var(--ink);
      font-size: 14px;
    }
    .t.soft {
      fill: var(--ink-soft);
      font-size: 12.5px;
    }
    .t.strong {
      font-weight: 700;
    }
    .mono {
      font-family: var(--font-mono);
    }
    .mid {
      text-anchor: middle;
    }
    .end {
      text-anchor: end;
    }
    .axis {
      stroke: var(--line);
      stroke-width: 2;
      fill: none;
    }
  }
</style>
