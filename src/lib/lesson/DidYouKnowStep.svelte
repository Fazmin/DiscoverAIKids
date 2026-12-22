<!-- A mystery box (Explorers) or a reveal card (Innovators). Optional: curiosity is its own reward. -->
<script lang="ts">
  import type { Step } from '$lib/api/types';
  import ComicArt from '$lib/components/ComicArt.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import { speak } from '$lib/narration.svelte';
  import { session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';

  let { step, tier, stepId, onopen }: { step: Extract<Step, { type: 'didYouKnow' }>; tier: number; stepId: string; onopen: () => void } = $props();
  let opened = $state(false);

  function open() {
    if (opened) return;
    opened = true;
    sfx.chime();
    onopen();
    if (session.profile?.settings.narration) speak(`Did you know? ${step.text}`, stepId, tier);
  }
</script>

<div class="dyk tier-{tier}">
  {#if !opened}
    <button class="box panel-art" onclick={open}>
      <span class="gift emoji sticker">{tier === 1 ? '🎁' : '💡'}</span>
      <span class="caption">
        <span class="label">{tier === 1 ? 'Did you know? Tap to open!' : 'Did you know? Reveal'}</span>
        <span class="sub">Optional, just for the curious</span>
      </span>
    </button>
  {:else}
    <div class="fact card">
      {#if step.emoji}<div class="art panel-art"><ComicArt picture={step.emoji} /></div>{/if}
      <div class="words">
        <h2 class="shout">Did you know?</h2>
        <p>{step.text}</p>
        <NarrateButton text={`Did you know? ${step.text}`} id={stepId} />
      </div>
    </div>
  {/if}
</div>

<style>
  .dyk {
    display: grid;
    place-items: center;
    min-height: 400px;
    --c: var(--sun);
  }
  .box {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 18px;
    width: min(560px, 100%);
    padding: 34px 0 0;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
    cursor: pointer;
    transition: transform var(--dur) var(--ease-spring);
  }
  .box:hover {
    transform: translateY(-4px) rotate(-1deg);
  }
  .gift {
    font-size: 170px;
    animation: jiggle 2.4s ease-in-out infinite;
  }
  .caption {
    display: grid;
    gap: 2px;
    width: 100%;
    padding: 16px 20px 18px;
    background: var(--surface);
    color: var(--ink);
  }
  .label {
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: var(--fs-h3);
  }
  .sub {
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .fact {
    display: grid;
    grid-template-columns: 300px 1fr;
    width: min(900px, 100%);
    overflow: hidden;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .fact:not(:has(.art)) {
    grid-template-columns: 1fr;
  }
  .art {
    display: grid;
    place-items: center;
    min-height: 300px;
    border-radius: 0;
  }
  .words {
    align-self: center;
    padding: 28px 38px;
  }
  .shout {
    margin: 0 0 8px;
  }
  .fact p {
    font-size: calc(var(--fs-body) * 1.12);
    margin: 0 0 18px;
  }
  .tier-2 .gift {
    font-size: 130px;
  }
  @keyframes jiggle {
    0%, 80%, 100% { transform: rotate(0); }
    85% { transform: rotate(-8deg); }
    90% { transform: rotate(8deg); }
    95% { transform: rotate(-4deg); }
  }
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .fact {
      grid-template-columns: 220px 1fr;
    }
    .words {
      padding: 24px 28px;
    }
  }
</style>
