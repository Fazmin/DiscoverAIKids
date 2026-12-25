<!-- Memory Boost: three quick questions from finished Worlds or Labs, to help ideas stick. -->
<script lang="ts">
  import { base } from '$app/paths';
  import { fly } from 'svelte/transition';
  import { api, errorText } from '$lib/api';
  import type { ReviewResult, ReviewStart } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import QuestionCard from '$lib/quiz/QuestionCard.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { celebrate } from '$lib/state/celebrate.svelte';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { pointsName, session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';
  import { LINES, voice } from '$lib/voice';

  requireProfile();

  let review = $state<ReviewStart | null>(null);
  let index = $state(0);
  let result = $state<ReviewResult | null>(null);
  let error = $state('');
  let finishing = $state(false);
  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const pid = profileId;
    if (!pid) return;
    setAccent(null);
    api
      .startReview(pid)
      .then((r) => {
        if (r.tier === 1) voice(LINES.memoryBoostStart);
        review = r;
      })
      .catch((e) => (error = errorText(e)));
  });

  const tier = $derived(review?.tier ?? session.profile?.tier ?? 1);
  const item = $derived(review?.questions[index]);
  const isLast = $derived(review ? index === review.questions.length - 1 : false);
  const from = $derived(
    item ? `${tier === 1 ? `World ${item.moduleNumber}` : `Lab ${String(item.moduleNumber).padStart(2, '0')}`} · ${item.moduleTitle}` : '',
  );

  $effect(() => {
    if (item) setAccent(item.moduleColor);
  });

  async function next() {
    if (!review) return;
    if (!isLast) {
      index += 1;
      sfx.pop();
      return;
    }
    finishing = true;
    try {
      result = await api.finishReview(review.attemptId);
      sfx.fanfare();
      if (tier === 1) voice(LINES.memoryBoostDone);
      celebrate(result.rewards, tier);
    } catch (e) {
      error = errorText(e);
    } finally {
      finishing = false;
    }
  }

  const message = $derived.by(() => {
    if (!result) return '';
    if (result.remembered === result.total) return tier === 1 ? 'You remembered them all! Your brain is getting stronger.' : 'All remembered first try. Those ideas are sticking.';
    return tier === 1
      ? `You remembered ${result.remembered} of ${result.total} first try. Bit will ask the tricky ones again soon. That's how remembering works!`
      : `${result.remembered} of ${result.total} remembered first try. The ones you missed come back tomorrow; spaced practice is how memory works.`;
  });
</script>

{#if error}
  <div class="page empty">
    {#if session.profile}<Bit size={140} mood="talk" color={session.profile.avatar.color} upgraded={tier === 2} />{/if}
    <h1>Nothing to review right now</h1>
    <p class="muted">Finish a quiz, then come back tomorrow for a Memory Boost.</p>
    <Button href="/home"><Icon name={tier === 1 ? 'map' : 'grid'} size={20} /> {tier === 1 ? 'Back to the map' : 'Back to Labs'}</Button>
  </div>
{:else if review}
  <div class="boost tier-{tier}">
    <header class="bar">
      <a class="icon-btn" href="{base}/home" aria-label="Leave Memory Boost"><Icon name="close" /></a>
      <div class="titles">
        <span class="eyebrow"><Icon name="bolt" size={16} /> Memory Boost</span>
        <span class="title">{result ? 'All done!' : from}</span>
      </div>
      {#if !result}
        <span class="dots" role="img" aria-label="Question {index + 1} of {review.questions.length}">
          {#each review.questions as _, i (i)}<span class={['dot', { on: i <= index }]}></span>{/each}
        </span>
      {/if}
      <ThemeToggle />
    </header>

    <main class="stage">
      {#if result}
        <section class="result card">
          {#if session.profile}<Bit size={tier === 1 ? 160 : 120} mood="cheer" color={session.profile.avatar.color} upgraded={tier === 2} />{/if}
          <h1>{tier === 1 ? 'Memory boosted!' : 'Review complete'}</h1>
          <p class="msg">{message}</p>
          {#if result.rewards.xpGained > 0}
            <p class="points"><Icon name="sparkle" size={20} /> +{result.rewards.xpGained} {pointsName(tier)}</p>
          {/if}
          <Button size="lg" href="/home"><Icon name={tier === 1 ? 'map' : 'grid'} size={20} /> {tier === 1 ? 'Back to the map' : 'Back to Labs'}</Button>
        </section>
      {:else if item}
        {#key item.question.id}
          <div class="qwrap card" in:fly={{ x: 60, duration: 350 }}>
            <QuestionCard
              question={item.question}
              {tier}
              avatarColor={session.profile?.avatar.color}
              autoRead={!!session.profile?.settings.narration}
              check={(a) => api.checkAnswer(review!.attemptId, item.question.id, a)}
              onnext={next}
              nextLabel={isLast ? (finishing ? 'Adding up…' : 'Finish') : 'Next question'}
            />
          </div>
        {/key}
      {/if}
    </main>
  </div>
{/if}

<style>
  .boost {
    min-height: var(--screen-h);
    display: flex;
    flex-direction: column;
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: 80vh;
    text-align: center;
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
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .title {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: calc(var(--fs-body) * 1.05);
  }
  .dots {
    display: flex;
    gap: 8px;
  }
  .dot {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--line);
    transition: background var(--dur);
  }
  .dot.on {
    background: var(--accent);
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
    max-width: 600px;
    margin: 0 auto;
    padding: 36px 40px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 10px;
  }
  .msg {
    color: var(--ink-soft);
    max-width: 44ch;
  }
  .muted {
    color: var(--ink-soft);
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
  .tier-2 .icon-btn {
    border-radius: var(--radius-sm);
    box-shadow: none;
    border: var(--w-thin) solid var(--edge-quiet);
  }
</style>
