<script lang="ts">
  import type { Step } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import ComicArt from '$lib/components/ComicArt.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import Scene, { type SceneName } from '$lib/components/Scene.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import { narration } from '$lib/narration.svelte';

  let { step, tier, avatarColor, stepId, scene }: { step: Extract<Step, { type: 'story' }>; tier: number; avatarColor: string; stepId: string; scene: SceneName } = $props();
  const talking = $derived(narration.speakingId === stepId);
</script>

<div class="story panel-art tier-{tier}">
  <Scene name={scene} />
  <div class="bit"><Bit size={tier === 1 ? 270 : 210} mood={talking ? 'talk' : (step.mood ?? 'talk')} color={avatarColor} upgraded={tier === 2} /></div>
  <div class="lines">
    {#each step.lines as line, i}
      <SpeechBubble delay={i * 420}>{line}</SpeechBubble>
    {/each}
    <div class="read"><NarrateButton text={step.lines.join(' ')} id={stepId} /></div>
  </div>
  {#if step.emoji}<div class="prop"><ComicArt picture={step.emoji} delay={700} /></div>{/if}
</div>

<style>
  .story {
    display: grid;
    grid-template-columns: auto minmax(0, 580px) auto;
    align-items: end;
    justify-content: center;
    gap: 44px;
    max-width: 1100px;
    min-height: 480px;
    margin: 0 auto;
    padding: 34px 44px 30px;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
    --ray-x: 24%;
    --ray-y: 62%;
  }
  /* Speech keeps the page's own colours on top of the painted scene. */
  .lines {
    display: flex;
    flex-direction: column;
    align-self: center;
    gap: 18px;
    color: var(--ink);
  }
  .read {
    margin-top: 4px;
  }
  .prop {
    width: 190px;
    align-self: center;
  }

  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .story {
      min-height: 640px;
      gap: 34px;
      padding: 30px 30px 26px;
      grid-template-columns: auto minmax(0, 1fr);
    }
    .prop {
      grid-column: 1 / -1;
      justify-self: center;
    }
  }
</style>
