<!-- A module quiz: one question at a time, then stars, a kind result and any badge earned. -->
<script lang="ts">
  import { base } from '$app/paths';
  import { fly } from 'svelte/transition';
  import { page } from '$app/state';
  import { api, errorText } from '$lib/api';
  import type { QuizResult, QuizStart } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Confetti from '$lib/components/Confetti.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Stars from '$lib/components/Stars.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import QuestionCard from '$lib/quiz/QuestionCard.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { celebrate } from '$lib/state/celebrate.svelte';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { pointsName, session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';
  import { LINES, voice } from '$lib/voice';

  requireProfile();

  let quiz = $state<QuizStart | null>(null);
  let index = $state(0);
  let result = $state<QuizResult | null>(null);
  let error = $state('');
  let finishing = $state(false);
  let round = $state(0);

  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const id = page.params.id;
    const pid = profileId;
    void round;
    if (!id || !pid) return;
    quiz = null;
    result = null;
    index = 0;
    api
      .startQuiz(pid, id)
      .then((q) => {
        setAccent(q.moduleColor);
        if (q.tier === 1) voice(LINES.quizStart);
        quiz = q;
      })
      .catch((e) => (error = errorText(e)));
  });

  const tier = $derived(quiz?.tier ?? 1);
  const question = $derived(quiz?.questions[index]);
  const isLast = $derived(quiz ? index === quiz.questions.length - 1 : false);
  const code = $derived(quiz ? (tier === 1 ? `World ${quiz.moduleNumber}` : `Lab ${String(quiz.moduleNumber).padStart(2, '0')}`) : '');

  async function next() {
    if (!quiz) return;
    if (!isLast) {
      index += 1;
      sfx.pop();
      return;
    }
    finishing = true;
    try {
      result = await api.finishQuiz(quiz.attemptId);
      sfx.fanfare();
      if (tier === 1) voice(LINES.quizStars[Math.max(0, result.stars - 1)]);
      celebrate(result.rewards, tier);
    } catch (e) {
      error = errorText(e);
    } finally {
      finishing = false;
    }
  }

  const headline = $derived.by(() => {
    if (!result) return '';
    if (tier === 1) return ['', 'You finished!', 'Great job!', 'Amazing!'][result.stars];
    return result.passed ? (result.stars === 3 ? 'Perfect score' : 'Passed') : 'Almost there';
  });

  const message = $derived.by(() => {
    if (!result || !quiz) return '';
    const firstTry = `${result.firstTryCorrect} of ${result.total} right on the first try.`;
    if (tier === 1) return result.stars === 3 ? `${firstTry} Wow!` : `${firstTry} Every try helps your brain grow!`;
    const pct = Math.round((result.firstTryCorrect / result.total) * 100);
    return result.passed
      ? `${firstTry} (${pct}%)`
      : `${firstTry} (${pct}%) You need ${result.passPercent}% to earn the badge. Each retake draws different questions.`;
  });
</script>

{#if error}
  <div class="page"><p>Couldn't run this quiz: {error}</p><Button href="/home">Back home</Button></div>
{:else if quiz}
  <div class="quiz tier-{tier}" style="--accent: {quiz.moduleColor}">
    <header class="bar">
      <a class="icon-btn" href="{base}/module/{quiz.moduleId}" aria-label="Leave the quiz"><Icon name="close" /></a>
      <div class="titles">
        <span class="eyebrow"><span class="emoji">{quiz.moduleIcon}</span> {code} · {quiz.moduleTitle}</span>
        <span class="title">{tier === 1 ? 'Quiz time!' : 'Lab quiz'}</span>
      </div>
      {#if !result}
        <span class="count"><span class="wide-only">Question </span>{index + 1} of {quiz.questions.length}</span>
        <span class="track" aria-hidden="true"><span style="width: {(index / quiz.questions.length) * 100}%"></span></span>
      {/if}
      <ThemeToggle />
    </header>

    <main class="stage">
      {#if result}
        <section class="result card">
          {#if result.stars === 3 || result.passed}<Confetti />{/if}
          {#if session.profile}<Bit size={tier === 1 ? 170 : 120} mood={result.passed ? 'cheer' : 'talk'} color={session.profile.avatar.color} upgraded={tier === 2} />{/if}
          <Stars value={result.stars} size={tier === 1 ? 54 : 40} animate />
          <h1>{headline}</h1>
          <p class="msg">{message}</p>
          {#if result.rewards.xpGained > 0}
            <p class="points"><Icon name="sparkle" size={20} /> +{result.rewards.xpGained} {pointsName(tier)}</p>
          {:else if result.bestStarsBefore >= result.stars}
            <p class="muted">Your best so far: {result.bestStarsBefore} {result.bestStarsBefore === 1 ? 'star' : 'stars'}.</p>
          {/if}
          <div class="actions">
            <Button variant="secondary" href="/module/{quiz.moduleId}"><Icon name="back" /> {tier === 1 ? 'Back to the World' : 'Back to the Lab'}</Button>
            {#if result.stars < 3}
              <Button onclick={() => (round += 1)}><Icon name="retry" size={20} /> Try again</Button>
            {:else}
              <Button href="/home"><Icon name={tier === 1 ? 'map' : 'grid'} size={20} /> {tier === 1 ? 'To the map' : 'All Labs'}</Button>
            {/if}
          </div>
        </section>
      {:else if question}
        {#key question.id}
          <div class="qwrap card" in:fly={{ x: 60, duration: 350 }}>
            <QuestionCard
              {question}
              {tier}
              avatarColor={session.profile?.avatar.color}
              autoRead={!!session.profile?.settings.narration}
              check={(a) => api.checkAnswer(quiz!.attemptId, question.id, a)}
              onnext={next}
              nextLabel={isLast ? (finishing ? 'Adding up…' : 'See my stars') : 'Next question'}
            />
          </div>
        {/key}
      {/if}
    </main>
  </div>
{/if}

<style>
  .quiz {
    min-height: var(--screen-h);
    display: flex;
    flex-direction: column;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 16px 32px;
  }
  .titles {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    margin-right: auto;
  }
  .title {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: calc(var(--fs-body) * 1.05);
  }
  .count {
    font-family: var(--font-heading);
    font-weight: 600;
    color: var(--ink-soft);
  }
  .track {
    width: 200px;
    height: 12px;
    border-radius: 9px;
    background: var(--line);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    background: var(--accent);
    border-radius: inherit;
    transition: width var(--dur-slow) var(--ease-out);
  }
  .icon-btn {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink-soft);
    box-shadow: var(--pop-sm);
  }
  .stage {
    flex: 1;
    display: grid;
    align-items: center;
    padding: 10px 40px 40px;
  }
  .qwrap {
    max-width: 960px;
    width: 100%;
    margin: 0 auto;
    padding: 32px 40px 36px;
  }
  .result {
    position: relative;
    max-width: 640px;
    margin: 0 auto;
    padding: 36px 40px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 10px;
  }
  .result h1 {
    margin: 6px 0 0;
  }
  .msg {
    color: var(--ink-soft);
    max-width: 44ch;
  }
  .points {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 18px;
    border-radius: 999px;
    background: var(--sun-soft);
    color: var(--amber-ink);
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .muted {
    color: var(--ink-soft);
  }
  .actions {
    display: flex;
    gap: 12px;
    margin-top: 12px;
  }
  .tier-2 .icon-btn {
    border-radius: var(--radius-sm);
    box-shadow: none;
    border: var(--w-thin) solid var(--edge-quiet);
  }

  /* Phones. */
  @media (max-width: 640px) {
    .titles {
      min-width: 0;
    }
    .bar {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 8px 12px;
      padding: 10px 14px;
    }
    .wide-only {
      display: none;
    }
    .bar > :global(.toggle) {
      display: none;
    }
    .titles .eyebrow {
      overflow: hidden;
      font-size: var(--fs-tiny);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .count {
      font-size: var(--fs-small);
      white-space: nowrap;
    }
    .track {
      grid-column: 1 / -1;
      width: 100%;
      height: 9px;
    }
    .stage {
      padding: 6px 14px 24px;
    }
    .qwrap {
      padding: 18px 16px 20px;
    }
    .result {
      padding: 24px 18px;
    }
    .actions {
      flex-wrap: wrap;
      justify-content: center;
    }
  }
</style>
