<script lang="ts">
  import type { Step, Word } from '$lib/api/types';
  import ComicArt from '$lib/components/ComicArt.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import { narration } from '$lib/narration.svelte';
  import { visuals } from '$lib/visuals';
  import WordText from './WordText.svelte';

  let { step, tier, color, stepId, glossary = [] }: { step: Extract<Step, { type: 'concept' }>; tier: number; color: string; stepId: string; glossary?: Word[] } = $props();

  const Visual = $derived(step.visual ? visuals[step.visual] : undefined);
  const reading = $derived(narration.speakingId === stepId);
  const spoken = $derived([step.title, step.text].filter(Boolean).join('. '));
</script>

<article class={[`concept card tier-${tier}`, { challenge: step.challenge }]}>
  <div class={['art', { 'panel-art': (!Visual && step.emoji) || step.visual === 'FairSafe' }]} style="--c: {color}">
    {#if Visual}
      <Visual {tier} {color} />
    {:else if step.emoji}
      <ComicArt picture={step.emoji} />
    {/if}
  </div>
  <div class="words">
    {#if step.challenge}<span class="tag"><span class="emoji">⭐</span> Challenge</span>{/if}
    {#if step.title}<h2>{step.title}</h2>{/if}
    <WordText class={['text', { reading }]} text={step.text} {glossary} />
    <NarrateButton text={spoken} id={stepId} />
  </div>
</article>

<style>
  /* One comic panel: the picture fills one side, edge to edge, the words the other. */
  .concept {
    display: grid;
    grid-template-columns: minmax(280px, 0.95fr) 1.05fr;
    max-width: 1060px;
    margin: 0 auto;
    overflow: hidden;
  }
  .art {
    display: grid;
    place-items: center;
    min-height: 400px;
    padding: 24px;
    border-radius: 0;
  }
  .art:not(.panel-art) {
    background: color-mix(in srgb, var(--c) 16%, var(--surface));
  }
  .words {
    align-self: center;
    padding: 34px 44px;
  }
  .words h2 {
    margin-bottom: 14px;
  }
  .words :global(.text) {
    font-size: calc(var(--fs-body) * 1.15);
    line-height: 1.5;
    max-width: var(--measure);
    padding: 2px 6px;
    margin: 0 -6px 20px;
    border-radius: 6px;
    transition: background var(--dur);
  }
  .words :global(.text.reading) {
    background: color-mix(in srgb, var(--sun) 34%, transparent);
  }
  .tier-2 .words :global(.text) {
    font-size: calc(var(--fs-body) * 1.05);
    line-height: 1.6;
  }
  .tier-2 .art {
    min-height: 360px;
    --art-max: 150px;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 12px;
    padding: 5px 16px 5px 12px;
    border: var(--w-thin) solid #1b1838;
    border-radius: 6px;
    background: var(--sun);
    color: #1b1838;
    font-family: var(--font-display);
    font-size: var(--fs-small);
    transform: rotate(-2deg);
  }

  /* iPad held upright: the picture sits above the words. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .concept {
      grid-template-columns: 1fr;
      max-width: 720px;
    }
    .art,
    .tier-2 .art {
      min-height: 320px;
    }
    .words {
      padding: 28px 34px 32px;
    }
  }
</style>
