<script lang="ts">
  import type { Step } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import { narration } from '$lib/narration.svelte';

  let { step, tier, avatarColor, stepId }: { step: Extract<Step, { type: 'story' }>; tier: number; avatarColor: string; stepId: string } = $props();
  const talking = $derived(narration.speakingId === stepId);
</script>

<div class="story tier-{tier}">
  <div class="bit"><Bit size={tier === 1 ? 250 : 160} mood={talking ? 'talk' : (step.mood ?? 'talk')} color={avatarColor} upgraded={tier === 2} /></div>
  <div class="lines">
    {#each step.lines as line, i}
      <SpeechBubble delay={i * 420}>{line}</SpeechBubble>
    {/each}
    <div class="read"><NarrateButton text={step.lines.join(' ')} id={stepId} /></div>
  </div>
  {#if step.emoji}<div class="prop emoji" aria-hidden="true">{step.emoji}</div>{/if}
</div>

<style>
  .story {
    display: grid;
    grid-template-columns: auto minmax(0, 560px) auto;
    align-items: center;
    justify-content: center;
    gap: 36px;
  }
  .lines {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .read {
    margin-top: 6px;
  }
  .prop {
    font-size: 120px;
    animation: pop-in var(--dur-slow) var(--ease-spring) 700ms both;
  }
  .tier-2 .lines :global(.bubble) {
    line-height: 1.5;
  }
</style>
