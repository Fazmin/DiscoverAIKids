<!-- A comic speech bubble: hand lettering, an ink outline and a tail that points at the speaker. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { tail = 'left', delay = 0, children }: { tail?: 'left' | 'bottom' | 'top' | 'none'; delay?: number; children: Snippet } = $props();
</script>

<div class="bubble tail-{tail}" style="animation-delay: {delay}ms">
  {@render children()}
  {#if tail !== 'none'}
    <svg class="tail" viewBox="0 0 40 34" aria-hidden="true"><path d="M40 4 Q20 12 3 30 Q24 28 40 24" /></svg>
  {/if}
</div>

<style>
  .bubble {
    position: relative;
    background: var(--surface);
    color: var(--ink);
    border: var(--w-bold) solid var(--edge);
    border-radius: 30px;
    padding: 18px 26px;
    box-shadow: var(--shadow);
    font-family: var(--font-speech);
    font-size: calc(var(--fs-body) * 1.12);
    font-weight: 700;
    line-height: 1.32;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  :global([data-tier='2']) .bubble {
    border-radius: 16px;
    padding: 15px 22px;
    font-size: calc(var(--fs-body) * 1.06);
  }
  .tail {
    position: absolute;
    width: 40px;
    height: 34px;
    overflow: visible;
  }
  .tail path {
    fill: var(--surface);
    stroke: var(--edge);
    stroke-width: var(--w-bold);
    stroke-linejoin: round;
    stroke-linecap: butt;
  }
  .tail-left .tail {
    right: calc(100% - 3px);
    top: 20px;
  }
  .tail-bottom .tail {
    left: calc(50% - 26px);
    top: calc(100% + 1px);
    transform: rotate(-90deg) scaleY(-1);
  }
  .tail-top .tail {
    left: calc(50% - 14px);
    bottom: calc(100% + 1px);
    transform: rotate(90deg);
  }
</style>
