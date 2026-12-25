<!--
  Plays a lesson one step at a time: one idea per screen, Back/Next at the bottom.
  Activities and checkpoints must be finished before Next opens. Progress is saved
  on every step, so a child can stop and resume.
-->
<script lang="ts">
  import { base } from '$app/paths';
  import { onMount, untrack } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { api } from '$lib/api';
  import type { Answer, LessonView, Rewards } from '$lib/api/types';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import ProgressDots from '$lib/components/ProgressDots.svelte';
  import { sceneFor } from '$lib/components/Scene.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import { narration, speak, stopSpeaking } from '$lib/narration.svelte';
  import QuestionCard from '$lib/quiz/QuestionCard.svelte';
  import { celebrate } from '$lib/state/celebrate.svelte';
  import { patchProfile, session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';
  import { LINES, voice } from '$lib/voice';
  import ActivityStep from './ActivityStep.svelte';
  import CelebrateStep from './CelebrateStep.svelte';
  import ConceptStep from './ConceptStep.svelte';
  import DidYouKnowStep from './DidYouKnowStep.svelte';
  import { narrationText } from './narrationText';
  import ReflectStep from './ReflectStep.svelte';
  import StoryStep from './StoryStep.svelte';

  let { view }: { view: LessonView } = $props();

  const steps = $derived(view.lesson.steps);
  const tier = $derived(view.tier);
  const profileId = session.profile!.id;
  const avatarColor = $derived(session.profile?.avatar.color ?? '#5B5BD6');
  const narrate = $derived(session.profile?.settings.narration ?? false);

  // The player is keyed by lesson, so starting from the saved step once is intended.
  // svelte-ignore state_referenced_locally
  let index = $state(Math.min(view.resumeStep, view.lesson.steps.length - 1));
  let direction = $state(1);
  let done = $state<Record<number, boolean>>({});
  let rewards = $state<Rewards | null>(null);
  let nudge = $state(false);
  let hinted = false;

  const step = $derived(steps[index]);
  const needsDone = $derived(step.type === 'activity' || step.type === 'checkpoint');
  const blocked = $derived(needsDone && !done[index]);
  const isLast = $derived(index === steps.length - 1);
  const code = $derived(tier === 1 ? `World ${view.moduleNumber}` : `Lab ${String(view.moduleNumber).padStart(2, '0')}`);

  onMount(() => {
    void api.startLesson(profileId, view.lesson.id);
    return () => stopSpeaking();
  });

  // Each time the step changes: save progress, read it aloud, finish on the last step.
  $effect(() => {
    const i = index;
    untrack(() => {
      stopSpeaking();
      const s = steps[i];
      if (s.type === 'celebrate') void finish();
      else void api.saveStep(profileId, view.lesson.id, i);
      if (narrate && s.type !== 'didYouKnow') {
        const text = narrationText(s, view.questions);
        setTimeout(() => {
          if (index === i) speak(text, `step-${i}`, tier);
        }, 350);
      }
      if (narrate && tier === 1 && s.type === 'didYouKnow') setTimeout(() => index === i && voice(LINES.didYouKnowTap), 350);
      // A child who can't read may not know what to do next: after a quiet while on a
      // step that's ready to leave, Bit says so (once per lesson).
      if (narrate && tier === 1 && !hinted && s.type !== 'celebrate') {
        const waitUntilQuiet = () => {
          if (index !== i || hinted) return;
          if (narration.speakingId || blocked) return void setTimeout(waitUntilQuiet, 1500);
          hinted = true;
          voice(LINES.tapNext);
        };
        setTimeout(waitUntilQuiet, 9000);
      }
    });
  });

  async function finish() {
    if (rewards) return;
    rewards = await api.completeLesson(profileId, view.lesson.id);
    sfx.fanfare();
    celebrate(rewards, tier);
  }

  function next() {
    if (blocked) {
      nudge = true;
      sfx.soft();
      if (narrate && tier === 1) voice(LINES.finishFirst);
      setTimeout(() => (nudge = false), 600);
      return;
    }
    if (index < steps.length - 1) {
      direction = 1;
      index += 1;
      sfx.whoosh();
    }
  }

  function back() {
    if (index > 0) {
      direction = -1;
      index -= 1;
    }
  }

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, [contenteditable]')) return;
    if (e.key === 'ArrowRight' && !isLast) next();
    if (e.key === 'ArrowLeft') back();
  }

  async function activityDone(i: number, component: string, metrics: Record<string, number>) {
    done[i] = true;
    const r = await api.recordActivity(profileId, view.lesson.id, i, component, metrics);
    celebrate(r, tier);
  }

  async function checkpoint(questionId: string, answer: Answer, attempt: number) {
    const r = await api.checkCheckpoint(profileId, questionId, answer, attempt);
    if (r.rewards) celebrate(r.rewards, tier);
    return r;
  }

  async function opened(cardId: string) {
    const r = await api.recordCuriosity(profileId, cardId);
    celebrate(r, tier);
  }

  async function toggleNarration() {
    if (!session.profile) return;
    stopSpeaking();
    await patchProfile({ settings: { ...session.profile.settings, narration: !narrate } });
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="lesson tier-{tier}" style="--accent: {view.moduleColor}">
  <header class="bar">
    <a class="icon-btn" href="{base}/module/{view.lesson.moduleId}" aria-label="Leave the lesson"><Icon name="close" /></a>
    <div class="titles">
      <span class="eyebrow"><span class="emoji">{view.moduleIcon}</span> {code} · Lesson {view.lesson.number} of {view.lessonCount}</span>
      <span class="title">{view.lesson.title}</span>
    </div>
    <ProgressDots total={steps.length} current={index} />
    <div class="tools">
      <button class={['icon-btn', { on: narrate }]} onclick={toggleNarration} aria-pressed={narrate} aria-label={narrate ? 'Turn off reading aloud' : 'Turn on reading aloud'} title="Read aloud">
        <Icon name={narrate ? 'speaker' : 'speaker-off'} />
      </button>
      <ThemeToggle />
    </div>
  </header>

  <main class="stage">
    {#key index}
      <div class="step" in:fly={{ x: 70 * direction, duration: 380, easing: cubicOut }}>
        {#if step.type === 'story'}
          <StoryStep {step} {tier} {avatarColor} scene={sceneFor(view.lesson.moduleId)} stepId="step-{index}" />
        {:else if step.type === 'concept'}
          <ConceptStep {step} {tier} color={view.moduleColor} stepId="step-{index}" glossary={view.glossary} />
        {:else if step.type === 'activity'}
          {const i = $derived(index)}
          <ActivityStep {step} {tier} color={view.moduleColor} {avatarColor} stepId="step-{index}" done={!!done[i]} oncomplete={(m) => activityDone(i, step.component, m)} />
        {:else if step.type === 'checkpoint'}
          {const i = $derived(index)}
          {const q = $derived(view.questions.find((x) => x.id === step.questionId))}
          {#if q}
            <div class="checkpoint card">
              <span class="eyebrow">{tier === 1 ? 'Quick check' : 'Checkpoint'}</span>
              <QuestionCard question={q} {tier} {avatarColor} readFeedback={narrate} check={(a, n) => checkpoint(q.id, a, n)} onresolved={() => (done[i] = true)} />
            </div>
          {/if}
        {:else if step.type === 'didYouKnow'}
          <DidYouKnowStep {step} {tier} stepId="step-{index}" onopen={() => opened(step.id)} />
        {:else if step.type === 'reflect'}
          <ReflectStep {step} {tier} lessonId={view.lesson.id} {avatarColor} stepId="step-{index}" scene={sceneFor(view.lesson.moduleId)} />
        {:else if step.type === 'celebrate'}
          <CelebrateStep {step} {view} {rewards} {avatarColor} />
        {/if}
      </div>
    {/key}
  </main>

  {#if !isLast}
    <footer class="controls">
      <Button variant="secondary" onclick={back} disabled={index === 0}><Icon name="back" /> Back</Button>
      {#if blocked}
        <span class={['hint', { nudge }]}>{step.type === 'activity' ? (tier === 1 ? 'Finish the activity to go on!' : 'Complete the activity to continue') : tier === 1 ? 'Answer the question to go on!' : 'Answer to continue'}</span>
      {/if}
      <Button size="lg" onclick={next} disabled={blocked}>Next <Icon name="next" /></Button>
    </footer>
  {/if}
</div>

<style>
  .lesson {
    min-height: var(--screen-h);
    display: flex;
    flex-direction: column;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 16px 32px;
  }
  .titles {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    margin-right: auto;
  }
  .title {
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: calc(var(--fs-body) * 1.12);
  }
  .tools {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .icon-btn {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border: none;
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink-soft);
    box-shadow: var(--pop-sm);
    cursor: pointer;
    text-decoration: none;
    flex: none;
  }
  .icon-btn:hover {
    color: var(--ink);
  }
  .icon-btn.on {
    background: var(--sun);
    color: #1b1838;
  }
  .stage {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: center;
    padding: 10px 40px 20px;
    overflow: hidden;
  }
  .step {
    grid-area: 1 / 1;
    width: 100%;
  }
  .checkpoint {
    max-width: 920px;
    margin: 0 auto;
    padding: 30px 40px 34px;
  }
  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 18px 32px 26px;
  }
  .hint {
    color: var(--ink-soft);
    font-family: var(--font-heading);
    font-weight: 500;
  }
  .hint.nudge {
    animation: wiggle 0.45s ease;
    color: color-mix(in srgb, var(--coral) var(--text-keep), var(--text-mix));
  }
  .tier-2 .icon-btn {
    border-radius: var(--radius-sm);
  }

  /* iPad held upright: more of the width for the activity. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .bar,
    .controls {
      padding-left: 20px;
      padding-right: 20px;
    }
    .stage {
      padding: 10px 20px 20px;
    }
    .checkpoint {
      padding: 26px 24px 30px;
    }
  }

  /* Phones: the title gets the first row to itself, the dots go under it. */
  @media (max-width: 640px) {
    .bar {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 6px 12px;
      padding: 10px 14px 8px;
    }
    .bar :global(.dots) {
      grid-column: 1 / -1;
      grid-row: 2;
      justify-content: center;
    }
    .titles .eyebrow {
      font-size: var(--fs-tiny);
    }
    .title {
      font-size: var(--fs-body);
    }
    .icon-btn {
      width: 44px;
      height: 44px;
    }
    .tools :global(.toggle) {
      display: none; /* it's on the map and the Me page; here the title needs the room */
    }
    .stage {
      padding: 6px 14px 16px;
    }
    .checkpoint {
      padding: 20px 16px 22px;
    }
    /* Next is always in reach of a thumb. */
    .controls {
      position: sticky;
      bottom: 0;
      z-index: 5;
      flex-wrap: wrap;
      gap: 4px 12px;
      padding: 8px 14px calc(8px + env(safe-area-inset-bottom));
      background: var(--bg);
      border-top: var(--w-thin) solid var(--line);
    }
    .hint {
      order: -1;
      flex: 1 0 100%;
      text-align: center;
      font-size: var(--fs-small);
    }
  }
</style>
