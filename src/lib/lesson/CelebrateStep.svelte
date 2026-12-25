<script lang="ts">
  import type { LessonView, Rewards, Step } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Burst from '$lib/components/Burst.svelte';
  import Button from '$lib/components/Button.svelte';
  import Confetti from '$lib/components/Confetti.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Scene, { sceneFor } from '$lib/components/Scene.svelte';
  import { pointsName } from '$lib/state/session.svelte';

  let { step, view, rewards, avatarColor }: { step: Extract<Step, { type: 'celebrate' }>; view: LessonView; rewards: Rewards | null; avatarColor: string } = $props();
  const tier = $derived(view.tier);
</script>

<div class="celebrate tier-{tier}">
  <div class="stage panel-art">
    <Scene name={sceneFor(view.lesson.moduleId)} />
    <Confetti />
    <span class="boom left"><Burst text={tier === 1 ? 'Ta-da!' : 'Done!'} size={tier === 1 ? 210 : 180} delay={260} /></span>
    <span class="boom right"><Burst text={tier === 1 ? 'Woo-hoo!' : 'Nice!'} size={tier === 1 ? 190 : 160} tilt={9} color="#5b5bd6" delay={420} /></span>
    <Bit size={(tier === 1 ? 230 : 190) - (view.lesson.words.length ? 60 : 0)} mood="cheer" color={avatarColor} upgraded={tier === 2} />
  </div>
  <p class="eyebrow">Lesson {view.lesson.number} of {view.lessonCount} complete</p>
  <h1>{tier === 1 ? 'Hooray!' : 'Lesson complete'}</h1>
  {#if step.text}<p class="text">{step.text}</p>{/if}
  {#if rewards && rewards.xpGained > 0}
    <p class="points"><Icon name="sparkle" size={22} /> +{rewards.xpGained} {pointsName(tier)}</p>
  {/if}
  {#if view.lesson.words.length}
    <section class="recap" aria-label="Words from this lesson">
      <h2>
        <Icon name="book" size={20} />
        {rewards?.newWords.length ? (tier === 1 ? 'New in your Word Bank' : 'Added to your glossary') : 'Words to remember'}
      </h2>
      <ul>
        {#each view.lesson.words as w (w.id)}
          <li>
            {#if w.emoji}<span class="emoji" aria-hidden="true">{w.emoji}</span>{/if}
            <span class="def"><b>{w.term}</b> {w.text}</span>
            <NarrateButton text="{w.term}. {w.text}" id="word-{w.id}" label={false} />
          </li>
        {/each}
      </ul>
    </section>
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
  /* What to take away: the lesson's words, each with its picture and meaning. */
  .recap {
    width: min(760px, 100%);
    margin: 10px 0 4px;
    animation: fade-up var(--dur) var(--ease-out) 400ms both;
  }
  .recap h2 {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin: 0 0 8px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .recap ul {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .recap li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    text-align: left;
    font-size: var(--fs-small);
    line-height: 1.4;
  }
  .recap .emoji {
    font-size: 30px;
    line-height: 1.2;
  }
  .def {
    flex: 1;
  }
  .def b {
    margin-right: 4px;
    font-family: var(--font-heading);
  }
  .celebrate {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 6px;
    padding-top: 10px;
  }
  .stage {
    display: grid;
    place-items: end center;
    width: min(760px, 100%);
    padding: 26px 20px 0;
    margin-bottom: 12px;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
    --ray-y: 70%;
  }
  .stage :global(.bit) {
    margin-bottom: 4px;
  }
  .boom {
    position: absolute;
    z-index: 1;
  }
  .boom.left {
    left: 5%;
    top: 22%;
  }
  .boom.right {
    right: 5%;
    top: 12%;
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
    border: var(--w-thin) solid #1b1838;
    border-radius: 999px;
    background: var(--sun);
    color: #1b1838;
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    animation: pop-in var(--dur-slow) var(--ease-spring) 300ms both;
  }
  .actions {
    display: flex;
    gap: 14px;
    margin-top: 18px;
  }
  @media (max-width: 640px) {
    .boom {
      scale: 0.6;
    }
    .actions {
      flex-wrap: wrap;
      justify-content: center;
    }
  }
</style>
