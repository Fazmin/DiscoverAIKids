<!--
  "A picture is numbers": a small pixel heart whose squares gently turn into the
  numbers a computer stores for them, and back again. Decorative.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier }: VisualProps = $props();

  const ROWS = ['01100110', '11111111', '11111111', '11111111', '01111110', '00111100', '00011000'];
  const COLORS = ['#FFFFFF', '#E53935'];
  const cells = ROWS.flatMap((row, y) => [...row].map((ch, x) => ({ x, y, v: Number(ch) })));
</script>

<div class="pixel-grid tier-{tier}" role="img" aria-label="A heart made of squares. Each square has a number: 1 for red, 0 for white.">
  <div class="grid">
    {#each cells as c}
      <span class="sq" style="background: {COLORS[c.v]}; animation-delay: {(c.x + c.y) * 70}ms">
        <span class={['num', { on: c.v === 1 }]} style="animation-delay: {(c.x + c.y) * 70}ms">{c.v}</span>
      </span>
    {/each}
  </div>
  <div class="key">
    <span><i style="background: {COLORS[1]}"></i> = 1</span>
    <span><i style="background: {COLORS[0]}"></i> = 0</span>
  </div>
</div>

<style>
  .pixel-grid {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 22px;
    width: 400px;
    max-width: 100%;
    height: 260px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(8, 28px);
    grid-auto-rows: 28px;
    padding: 6px;
    border-radius: 12px;
    background: var(--surface);
    box-shadow: var(--pop-sm);
  }
  .sq {
    position: relative;
    display: grid;
    place-items: center;
    box-shadow: inset 0 0 0 1px rgb(30 34 69 / 0.12);
  }
  .num {
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: 15px;
    color: #1e2245;
    opacity: 0;
    animation: show-num 6s ease-in-out infinite;
  }
  .num.on {
    color: #ffffff;
  }
  @keyframes show-num {
    0%,
    30% {
      opacity: 0;
    }
    45%,
    85% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  .key {
    display: grid;
    gap: 12px;
    font-family: var(--font-mono);
    font-weight: 700;
    font-size: var(--fs-body);
    color: var(--ink);
  }
  .key span {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .key i {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    box-shadow: inset 0 0 0 var(--w-thin) var(--edge-quiet);
  }
  /* Reduced motion: show the numbers all the time. */
  :global([data-motion='reduced']) .num {
    animation: none;
    opacity: 1;
  }
</style>
