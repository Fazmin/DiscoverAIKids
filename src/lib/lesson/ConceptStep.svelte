<script lang="ts">
  import type { Step } from '$lib/api/types';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import { narration } from '$lib/narration.svelte';
  import { visuals } from '$lib/visuals';

  let { step, tier, color, stepId }: { step: Extract<Step, { type: 'concept' }>; tier: number; color: string; stepId: string } = $props();

  const Visual = $derived(step.visual ? visuals[step.visual] : undefined);
  const reading = $derived(narration.speakingId === stepId);
  const spoken = $derived([step.title, step.text].filter(Boolean).join('. '));
</script>

<article class={[`concept card tier-${tier}`, { challenge: step.challenge }]}>
  <div class="art" style="--c: {color}">
    {#if Visual}
      <Visual {tier} {color} />
    {:else if step.emoji}
      <span class="emoji big">{step.emoji}</span>
    {/if}
  </div>
  <div class="words">
    {#if step.challenge}<span class="tag">⭐ Challenge</span>{/if}
    {#if step.title}<h2>{step.title}</h2>{/if}
    <p class={['text', { reading }]}>{step.text}</p>
    <NarrateButton text={spoken} id={stepId} />
  </div>
</article>

<style>
  .concept {
    display: grid;
    grid-template-columns: minmax(240px, 0.9fr) 1.1fr;
    align-items: center;
    gap: 40px;
    padding: 40px 48px;
    max-width: 1020px;
    margin: 0 auto;
  }
  .art {
    display: grid;
    place-items: center;
    min-height: 260px;
    border-radius: var(--radius-lg);
    background:
      radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c) 22%, var(--surface)) 0%, color-mix(in srgb, var(--c) 6%, var(--surface)) 70%);
  }
  .big {
    font-size: 104px;
    letter-spacing: 0.06em;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .words h2 {
    margin-bottom: 12px;
  }
  .text {
    font-size: calc(var(--fs-body) * 1.15);
    line-height: 1.5;
    max-width: var(--measure);
    padding: 2px 6px;
    margin: 0 -6px 20px;
    border-radius: 10px;
    transition: background var(--dur);
  }
  .text.reading {
    background: color-mix(in srgb, var(--sun) 28%, transparent);
  }
  .tier-2 .text {
    font-size: calc(var(--fs-body) * 1.05);
    line-height: 1.6;
  }
  .tier-2 .art {
    min-height: 220px;
  }
  .tier-2 .big {
    font-size: 80px;
  }
  .tag {
    display: inline-block;
    margin-bottom: 10px;
    padding: 4px 14px;
    border-radius: 999px;
    background: var(--sun-soft);
    color: var(--amber-ink);
    font-weight: 700;
    font-size: var(--fs-small);
  }
  .challenge {
    outline: 3px dashed color-mix(in srgb, var(--sun) 70%, transparent);
    outline-offset: -10px;
  }
</style>
