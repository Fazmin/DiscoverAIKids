<!--
  Lab 9: a strip of four small frames from the diffusion demo, from pure noise to a
  clear picture, with "remove predicted noise" arrows between them. Drawn once with the
  same code as the Denoise Stepper (pictures made in code, not by a model). Decorative.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { runDiffusion, toPixels } from '$lib/sims/diffusion';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();

  const W = 74;
  const H = 48;
  const PICK = [0, 4, 7, 10];
  let canvases: (HTMLCanvasElement | null)[] = $state(PICK.map(() => null));

  onMount(() => {
    const frames = runDiffusion('balloon', 2, 10, W, H);
    PICK.forEach((k, i) => {
      const ctx = canvases[i]?.getContext('2d');
      if (!ctx) return;
      const img = ctx.createImageData(W, H);
      img.data.set(toPixels(frames[k].image));
      ctx.putImageData(img, 0, 0);
    });
  });
</script>

<div class={['noise-steps', `tier-${tier}`]} style="--c: {color}" role="img" aria-label="Four frames: pure noise slowly becomes a picture of a hot-air balloon as predicted noise is removed.">
  <div class="strip">
    {#each PICK as k, i}
      <figure>
        <canvas bind:this={canvases[i]} width={W} height={H} aria-hidden="true"></canvas>
        <figcaption class="mono">step {k}</figcaption>
      </figure>
      {#if i < PICK.length - 1}<span class="arrow" aria-hidden="true">→</span>{/if}
    {/each}
  </div>
  <p class="cap">remove predicted noise, again and again</p>
</div>

<style>
  .noise-steps {
    width: 100%;
    max-width: 400px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }
  .strip {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  figure {
    margin: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  canvas {
    width: 74px;
    height: 48px;
    border-radius: 6px;
    border: 2px solid color-mix(in srgb, var(--c) 60%, var(--line));
    background: var(--surface-2);
  }
  figcaption {
    font-size: 11px;
    color: var(--ink-soft);
  }
  .arrow {
    color: color-mix(in srgb, var(--c) 70%, var(--ink-soft));
    font-weight: 700;
    margin-bottom: 16px;
  }
  .cap {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-soft);
  }
</style>
