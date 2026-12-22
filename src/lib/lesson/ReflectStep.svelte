<!-- Make it personal. Explorers tell a grown-up; Innovators may write a private note (never graded). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import type { Step } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import Scene, { type SceneName } from '$lib/components/Scene.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import { session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';

  let { step, tier, lessonId, avatarColor, stepId, scene }: { step: Extract<Step, { type: 'reflect' }>; tier: number; lessonId: string; avatarColor: string; stepId: string; scene: SceneName } = $props();

  let promised = $state(false);
  let note = $state('');
  let saved = $state(false);

  onMount(async () => {
    if (tier === 2 && session.profile) note = (await api.getReflection(session.profile.id, lessonId)) ?? '';
  });

  async function save() {
    if (!session.profile) return;
    await api.saveReflection(session.profile.id, lessonId, note);
    saved = true;
    sfx.chime();
  }
</script>

{#if tier === 1}
  <div class="reflect-1 panel-art">
    <Scene name={scene} />
    <Bit size={230} mood={promised ? 'cheer' : 'talk'} color={avatarColor} />
    <div class="col">
      <SpeechBubble>{step.prompt}</SpeechBubble>
      <div class="row">
        <NarrateButton text={step.prompt} id={stepId} />
        <Button variant={promised ? 'success' : 'primary'} onclick={() => { promised = true; sfx.chime(); }}>
          <span class="emoji">👍</span> {promised ? 'Great!' : 'I will!'}
        </Button>
      </div>
    </div>
  </div>
{:else}
  <div class="reflect-2 card">
    <span class="eyebrow">Think about it</span>
    <h2>{step.prompt}</h2>
    <textarea bind:value={note} oninput={() => (saved = false)} rows="5" maxlength="2000" placeholder="Write a few sentences… (optional)"></textarea>
    <div class="row">
      <span class="muted">Your notes are private and never graded.</span>
      <Button variant="secondary" onclick={save} disabled={!note.trim()}>{saved ? 'Saved ✓' : 'Save note'}</Button>
    </div>
  </div>
{/if}

<style>
  .reflect-1 {
    display: flex;
    align-items: end;
    justify-content: center;
    gap: 44px;
    max-width: 1000px;
    min-height: 440px;
    margin: 0 auto;
    padding: 34px 44px 28px;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
    --ray-x: 24%;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 18px;
    max-width: 540px;
    align-self: center;
    color: var(--ink);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .reflect-2 {
    max-width: 780px;
    margin: 0 auto;
    padding: 32px 36px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .reflect-2 h2 {
    margin: 0;
    font-size: var(--fs-h3);
    line-height: 1.35;
  }
  textarea {
    width: 100%;
    padding: 14px 16px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface-2);
    resize: vertical;
    line-height: 1.5;
  }
  textarea:focus {
    outline: none;
    border-color: var(--primary);
  }
  .muted {
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
</style>
