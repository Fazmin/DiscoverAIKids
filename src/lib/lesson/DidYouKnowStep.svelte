<!-- A mystery box (Explorers) or a reveal card (Innovators). Optional: curiosity is its own reward. -->
<script lang="ts">
  import type { Step } from '$lib/api/types';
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
    <button class="box" onclick={open}>
      <span class="gift emoji">{tier === 1 ? '🎁' : '💡'}</span>
      <span class="label">{tier === 1 ? 'Did you know? Tap to open!' : 'Did you know? Reveal'}</span>
      <span class="sub">Optional, just for the curious</span>
    </button>
  {:else}
    <div class="fact card">
      {#if step.emoji}<span class="emoji fact-emoji">{step.emoji}</span>{/if}
      <div>
        <span class="eyebrow">Did you know?</span>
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
    min-height: 380px;
  }
  .box {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 40px 60px;
    border: 4px dashed color-mix(in srgb, var(--sun) 70%, var(--line));
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--sun) 10%, var(--surface));
    color: var(--ink);
    cursor: pointer;
    transition: transform var(--dur) var(--ease-spring);
  }
  .box:hover {
    transform: translateY(-4px) rotate(-1deg);
  }
  .gift {
    font-size: 110px;
    animation: jiggle 2.4s ease-in-out infinite;
  }
  .label {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-h3);
  }
  .sub {
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .fact {
    display: flex;
    align-items: center;
    gap: 30px;
    max-width: 820px;
    padding: 36px 44px;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .fact-emoji {
    font-size: 96px;
  }
  .fact p {
    font-size: calc(var(--fs-body) * 1.15);
    margin: 6px 0 16px;
  }
  .tier-2 .gift {
    font-size: 72px;
  }
  @keyframes jiggle {
    0%, 80%, 100% { transform: rotate(0); }
    85% { transform: rotate(-8deg); }
    90% { transform: rotate(8deg); }
    95% { transform: rotate(-4deg); }
  }
</style>
