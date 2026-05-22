<!--
  "How sure is Bit?" A blurry picture gets clearer as the child slides; Bit's guess
  and its confidence change with what it can see. Shows that AI guesses come with
  a level of certainty, and that more information helps.

  props: { rounds: [{ emoji, stages: [{ upTo, guess, guessEmoji, confidence }] }] }
  metrics: { rounds }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Stage = { upTo: number; guess: string; guessEmoji?: string; confidence: number };
  type Round = { emoji: string; stages: Stage[] };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();
  // svelte-ignore state_referenced_locally
  const rounds: Round[] = props.rounds ?? [];

  let r = $state(0);
  let look = $state(0);
  let finished = $state<boolean[]>(rounds.map(() => false));

  const round = $derived(rounds[r]);
  const stage = $derived(round.stages.find((s) => look <= s.upTo) ?? round.stages.at(-1)!);
  const clear = $derived(look >= 100);
  const blur = $derived(((100 - look) / 100) * 20);
  const words = (c: number) => (c >= 85 ? 'Very sure!' : c >= 55 ? 'Kind of sure' : c >= 30 ? 'Not very sure' : 'Just guessing');

  $effect(() => {
    if (clear && !finished[r]) {
      finished[r] = true;
      sfx.chime();
      if (finished.every(Boolean)) oncomplete({ rounds: rounds.length });
    }
  });

  function nextRound() {
    r = (r + 1) % rounds.length;
    look = 0;
    sfx.pop();
  }
</script>

<div class="zoom">
  <div class="picture card">
    <span class="emoji subject" style="filter: blur({blur}px)">{round.emoji}</span>
    <label class="slider">
      <span>Help Bit look closer</span>
      <input type="range" min="0" max="100" step="1" bind:value={look} aria-label="How clearly Bit can see" />
    </label>
  </div>

  <div class="bit card">
    <Bit size={tier === 1 ? 150 : 110} mood={clear ? 'cheer' : look < 30 ? 'think' : 'talk'} color={avatarColor} upgraded={tier === 2} />
    <p class="guess" aria-live="polite">
      {clear ? "It's" : 'Is it'}
      <b>{stage.guess}</b>{clear ? '!' : '?'}{#if stage.guessEmoji}&nbsp;<span class="emoji">{stage.guessEmoji}</span>{/if}
    </p>
    <div class="meter" role="img" aria-label="Bit is {stage.confidence}% sure">
      <span style="width: {stage.confidence}%"></span>
    </div>
    <p class="sure"><b>{stage.confidence}%</b> sure · {words(stage.confidence)}</p>
    {#if clear && rounds.length > 1}
      <Button variant="secondary" onclick={nextRound}>{finished.every(Boolean) ? 'Play again' : 'Next picture'}</Button>
    {/if}
  </div>
</div>

<style>
  .zoom {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 22px;
  }
  .card {
    padding: 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .subject {
    font-size: 170px;
    transition: filter 0.15s linear;
    user-select: none;
  }
  .slider {
    width: 100%;
    display: grid;
    gap: 8px;
    font-family: var(--font-heading);
    font-weight: 600;
    text-align: center;
  }
  input[type='range'] {
    width: 100%;
    height: 34px;
    accent-color: var(--primary);
    cursor: pointer;
  }
  .guess {
    margin: 0;
    font-family: var(--font-heading);
    font-size: var(--fs-h3);
    text-align: center;
  }
  .meter {
    width: 100%;
    height: 18px;
    border-radius: 99px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, var(--coral), var(--sun), var(--mint));
    transition: width 0.25s var(--ease-out);
  }
  .sure {
    margin: 0;
    color: var(--ink-soft);
  }
</style>
