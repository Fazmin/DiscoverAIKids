<script lang="ts">
  import type { LessonView, Rewards, Step } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Confetti from '$lib/components/Confetti.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { pointsName } from '$lib/state/session.svelte';

  let { step, view, rewards, avatarColor }: { step: Extract<Step, { type: 'celebrate' }>; view: LessonView; rewards: Rewards | null; avatarColor: string } = $props();
  const tier = $derived(view.tier);
</script>

<div class="celebrate tier-{tier}">
  <Confetti />
  <Bit size={tier === 1 ? 220 : 150} mood="cheer" color={avatarColor} upgraded={tier === 2} />
  <p class="eyebrow">Lesson {view.lesson.number} of {view.lessonCount} complete</p>
  <h1>{tier === 1 ? 'Hooray!' : 'Lesson complete'}</h1>
  {#if step.text}<p class="text">{step.text}</p>{/if}
  {#if rewards && rewards.xpGained > 0}
    <p class="points"><Icon name="sparkle" size={22} /> +{rewards.xpGained} {pointsName(tier)}</p>
  {/if}
  <div class="actions">
    <Button variant="secondary" href="/module/{view.lesson.moduleId}"><Icon name="back" /> {tier === 1 ? 'Back to the World' : 'Back to the Lab'}</Button>
    {#if view.nextLessonId}
      <Button size="lg" href="/lesson/{view.nextLessonId}">Next lesson <Icon name="next" /></Button>
    {:else if view.quizId}
      <Button size="lg" variant="sun" href="/quiz/{view.quizId}"><Icon name="star" /> Take the quiz</Button>
    {/if}
  </div>
</div>

<style>
  .celebrate {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 6px;
    padding-top: 10px;
  }
  h1 {
    margin: 0;
  }
  .text {
    font-size: calc(var(--fs-body) * 1.1);
    color: var(--ink-soft);
    max-width: 40ch;
  }
  .points {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 20px;
    border-radius: 999px;
    background: var(--sun-soft);
    color: var(--amber-ink);
    font-family: var(--font-heading);
    font-weight: 600;
    animation: pop-in var(--dur-slow) var(--ease-spring) 300ms both;
  }
  .actions {
    display: flex;
    gap: 14px;
    margin-top: 18px;
  }
</style>
