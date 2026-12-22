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
    gap: 7px;
  }
  .dot {
    width: 14px;
    height: 14px;
    border: 2px solid var(--edge);
    border-radius: 99px;
    background: var(--surface);
    transition: all var(--dur) var(--ease-spring);
  }
  .dot.done {
    background: var(--accent);
  }
  .dot.now {
    width: 34px;
    background: var(--sun);
  }
  :global([data-tier='2']) .dot {
    width: 12px;
    height: 12px;
  }
  :global([data-tier='2']) .dot.now {
    width: 28px;
  }
</style>
