<script lang="ts">
  let { total, current }: { total: number; current: number } = $props();
</script>

<div class="dots" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={current + 1} aria-label="Lesson progress">
  {#each Array(total) as _, i}
    <span class={['dot', { done: i < current, now: i === current }]}></span>
  {/each}
</div>

<style>
  .dots {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .dot {
    width: 12px;
    height: 12px;
    border-radius: 99px;
    background: var(--line);
    transition: all var(--dur) var(--ease-spring);
  }
  .dot.done {
    background: color-mix(in srgb, var(--accent) 70%, var(--surface));
  }
  .dot.now {
    width: 30px;
    background: var(--accent);
  }
  :global([data-tier='2']) .dot {
    width: 9px;
    height: 9px;
  }
  :global([data-tier='2']) .dot.now {
    width: 24px;
  }
</style>
