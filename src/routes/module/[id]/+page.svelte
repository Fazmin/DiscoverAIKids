<!-- A World (Tier 1) or Lab (Tier 2): its lessons, quiz, badge, a job card and grown-up notes. -->
<script lang="ts">
  import { base } from '$app/paths';
  import { LINES, lineFor, voice } from '$lib/voice';
  import { page } from '$app/state';
  import { api } from '$lib/api';
  import type { LessonCard, ModuleDetail } from '$lib/api/types';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import BadgeIcon from '$lib/components/BadgeIcon.svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import Scene, { sceneFor } from '$lib/components/Scene.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import Stars from '$lib/components/Stars.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { session } from '$lib/state/session.svelte';

  requireProfile();

  let detail = $state<ModuleDetail | null>(null);
  let error = $state('');

  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const id = page.params.id;
    const pid = profileId;
    if (!id || !pid) return;
    api
      .getModule(pid, id)
      .then((d) => {
        detail = d;
        setAccent(d.module.color);
        if (d.module.tier === 1 && d.module.intro) voice([d.module.intro, LINES.moduleHint]);
      })
      .catch((e) => (error = String(e)));
  });

  const m = $derived(detail?.module);
  const tier = $derived(m?.tier ?? 1);
  const code = $derived(m ? (tier === 1 ? `World ${m.number}` : m.kind === 'capstone' ? 'Capstone' : `Lab ${String(m.number).padStart(2, '0')}`) : '');
  const nextLesson = $derived(detail?.lessons.find((l) => l.status === 'started' || l.status === 'available') ?? null);
  const allDone = $derived(detail?.lessons.every((l) => l.status === 'completed') ?? false);
  const ideas: Record<string, string> = { P: 'Perception', R: 'Representation & Reasoning', L: 'Learning', N: 'Natural Interaction', S: 'Societal Impact' };

  function stoneLabel(l: LessonCard) {
    return { completed: 'Done', started: 'Keep going', available: 'Start', locked: 'Locked' }[l.status];
  }
</script>

{#if error}
  <div class="page"><p>Couldn't open this module: {error}</p><Button href="/home">Back home</Button></div>
{:else if detail && m}
  <div class="page" style="--c: {m.color}">
    <AppHeader />

    {#if detail.status === 'soon'}
      <section class="soon card">
        <span class="emoji big">{m.icon}</span>
        <h1>{m.title}</h1>
        <p>This {tier === 1 ? 'World' : 'Lab'} is still being built. Check back soon!</p>
        <Button href="/home"><Icon name="back" /> Back</Button>
      </section>
    {:else}
      <section class="hero panel-art fade-up">
        <Scene name={sceneFor(m.id)} />
        <div class="hero-art" aria-hidden="true"><span class="emoji sticker">{m.icon}</span></div>
        <div class="hero-text">
          <span class="eyebrow">{code}{#if tier === 2}{` · ${m.kind === 'elective' ? 'Elective' : 'Core'} · ${m.bigIdeas.map((b) => ideas[b] ?? b).join(', ')}`}{/if}</span>
          <h1>{m.title}</h1>
          <p class="subtitle">{m.subtitle}</p>
          {#if m.updated}
            {const d = $derived(new Date(`${m.updated.length === 7 ? `${m.updated}-01` : m.updated}T12:00:00`))}
            <p class="updated chip" title="This World is about AI right now, so it is checked and updated often.">
              <Icon name="clock" size={16} /> Last checked {d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </p>
          {/if}
          {#if tier === 2 && m.summary}<p class="summary">{m.summary}</p>{/if}
          {#if nextLesson}
            <Button size="lg" href="/lesson/{nextLesson.id}"><Icon name="play" size={20} /> {nextLesson.status === 'started' ? 'Continue' : nextLesson.number === 1 ? 'Start' : 'Next lesson'}: {nextLesson.title}</Button>
          {:else if allDone && detail.quiz && !detail.quiz.passed}
            <Button size="lg" variant="sun" href="/quiz/{detail.quiz.id}"><Icon name="star" size={20} /> Take the quiz</Button>
          {/if}
        </div>
        {#if tier === 1 && m.intro}
          <div class="intro">
            <SpeechBubble tail="bottom">{m.intro}</SpeechBubble>
            <div class="intro-bit">
              {#if session.profile}<Bit size={120} mood="talk" color={session.profile.avatar.color} />{/if}
              <NarrateButton text={m.intro} id="intro-{m.id}" label={false} />
            </div>
          </div>
        {/if}
      </section>

      <section class="journey" aria-label="Lessons">
        {#if tier === 1}
          <ol class="stones">
            {#each detail.lessons as l, i (l.id)}
              <li class="stone status-{l.status}" style="animation-delay: {i * 80}ms">
                {#if l.status === 'locked'}
                  <span class="disc"><Icon name="lock" size={28} /></span>
                {:else}
                  <a class="disc" href="{base}/lesson/{l.id}" aria-label="Lesson {l.number}: {l.title} ({stoneLabel(l)})">
                    {#if l.status === 'completed'}<Icon name="check" size={34} />{:else}{l.number}{/if}
                  </a>
                {/if}
                <span class="s-title">{l.title}</span>
                <span class="s-meta"><Icon name="clock" size={15} /> {l.minutes} min</span>
              </li>
            {/each}
            {#if detail.quiz}
              <li class={['stone quiz', { open: detail.quiz.unlocked }]}>
                {#if detail.quiz.unlocked}
                  <a class="disc" href="{base}/quiz/{detail.quiz.id}" aria-label="Quiz"><Icon name="star" size={34} /></a>
                {:else}
                  <span class="disc"><Icon name="star" size={34} /></span>
                {/if}
                <span class="s-title">Quiz</span>
                <span class="s-meta"><Stars value={detail.quiz.bestStars} size={16} /></span>
              </li>
            {/if}
          </ol>
        {:else}
          <ol class="rows card">
            {#each detail.lessons as l (l.id)}
              <li class="lrow status-{l.status}">
                <span class="lnum mono">{String(l.number).padStart(2, '0')}</span>
                <span class="ltitle">{l.title}</span>
                <span class="lmeta"><Icon name="clock" size={15} /> {l.minutes} min</span>
                {#if l.status === 'locked'}
                  <span class="lstate"><Icon name="lock" size={16} /> Locked</span>
                {:else}
                  <Button size="sm" variant={l.status === 'completed' ? 'secondary' : 'primary'} href="/lesson/{l.id}">
                    {l.status === 'completed' ? 'Review' : l.status === 'started' ? 'Resume' : 'Start'}
                  </Button>
                {/if}
              </li>
            {/each}
            {#if detail.quiz}
              <li class="lrow quiz-row">
                <span class="lnum mono">QZ</span>
                <span class="ltitle">Lab quiz · {detail.quiz.questionCount} questions · pass at 80% first-try</span>
                <span class="lmeta"><Stars value={detail.quiz.bestStars} size={15} /></span>
                {#if detail.quiz.unlocked}
                  <Button size="sm" variant="sun" href="/quiz/{detail.quiz.id}">{detail.quiz.attempts ? 'Retake' : 'Take quiz'}</Button>
                {:else}
                  <span class="lstate"><Icon name="lock" size={16} /> After the lessons</span>
                {/if}
              </li>
            {/if}
          </ol>
        {/if}
      </section>

      <section class="extras">
        <div class="badge-card card">
          <BadgeIcon icon={detail.badge.icon} color={detail.badge.color} size={86} earned={!!detail.badge.earnedAt} />
          <div>
            <span class="eyebrow">{detail.badge.earnedAt ? (tier === 1 ? 'Sticker earned!' : 'Badge earned') : tier === 1 ? 'Sticker to win' : 'Badge'}</span>
            <h3>{detail.badge.name}</h3>
            <p>{detail.badge.description}</p>
          </div>
        </div>
        {#if m.job}
          <div class="job card">
            <span class="emoji job-icon">{m.job.icon}</span>
            <div>
              <span class="eyebrow">Meet an AI job</span>
              <h3>{m.job.title}</h3>
              <p>{m.job.text}</p>
            </div>
          </div>
        {/if}
      </section>

      {#if m.grownups}
        <details class="grownups card">
          <summary><Icon name="info" size={20} /> For grown-ups</summary>
          <p>{m.grownups.summary}</p>
          <p class="eyebrow">Talk about it</p>
          <ul>{#each m.grownups.discuss as q}<li>{q}</li>{/each}</ul>
          {#if m.grownups.unplugged}
            <p class="eyebrow">Try it unplugged</p>
            <p>{m.grownups.unplugged}</p>
          {/if}
        </details>
      {/if}
    {/if}
  </div>
{/if}

<style>
  /* The World's splash page: its scene, its landmark, and a caption box with the title. */
  .hero {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 34px;
    min-height: 330px;
    margin: 6px 0 40px;
    padding: 30px 36px;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
    --ray-x: 14%;
  }
  .hero-art .emoji {
    display: block;
    padding: 0.14em 0.06em;
    margin: -0.14em -0.06em;
    font-size: 176px;
    transform: rotate(-5deg);
  }
  :global([data-tier='2']) .hero-art .emoji {
    font-size: 140px;
  }
  .hero-text {
    justify-self: start;
    padding: 22px 28px 24px;
    border-radius: var(--radius-sm);
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--shadow);
  }
  .hero-text > :last-child {
    margin-bottom: 0;
  }
  .hero-text h1 {
    margin: 2px 0 6px;
  }
  .subtitle {
    color: var(--ink-soft);
    font-size: calc(var(--fs-body) * 1.05);
  }
  .summary {
    max-width: 60ch;
  }
  .intro {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    max-width: 290px;
    color: var(--ink);
  }
  .intro :global(.bubble) {
    font-size: var(--fs-small);
  }
  .intro-bit {
    display: flex;
    align-items: flex-end;
    gap: 8px;
  }
  .updated {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: -4px 0 12px;
    background: var(--sun-soft);
    color: var(--amber-ink);
  }

  .stones {
    list-style: none;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    gap: 22px;
    padding: 0;
    margin: 0 0 36px;
    position: relative;
  }
  .stones::before {
    content: '';
    position: absolute;
    top: 52px;
    left: 12%;
    right: 12%;
    border-top: 4px dashed var(--edge-quiet);
    z-index: -1;
  }
  .stone {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: 190px;
    text-align: center;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .disc {
    display: grid;
    place-items: center;
    width: 104px;
    height: 104px;
    border-radius: 50%;
    border: var(--w-line) solid var(--edge);
    background: color-mix(in srgb, var(--c) 78%, white);
    color: #1b1838;
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: 46px;
    text-decoration: none;
    box-shadow: 0 5px 0 var(--drop);
    transition: transform var(--dur) var(--ease-spring);
  }
  a.disc:hover {
    transform: translateY(-5px) scale(1.04);
  }
  .status-completed .disc {
    background: var(--mint);
    color: var(--mint-ink);
  }
  .status-available .disc,
  .status-started .disc {
    animation: here 2.2s ease-in-out infinite;
  }
  .status-locked .disc,
  .quiz:not(.open) .disc {
    background: var(--surface-2);
    color: var(--ink-faint);
    border: var(--w-line) dashed var(--ink-faint);
    box-shadow: none;
  }
  .quiz.open .disc {
    background: var(--sun);
    color: #1b1838;
  }
  .s-title {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    line-height: 1.2;
  }
  .s-meta {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  @keyframes here {
    0%, 100% { transform: translateY(0); }
    45% { transform: translateY(-9px); }
  }

  .rows {
    list-style: none;
    padding: 6px 0;
    margin: 0 0 28px;
  }
  .lrow {
    display: grid;
    grid-template-columns: 52px 1fr auto 130px;
    align-items: center;
    gap: 14px;
    padding: 12px 20px;
    border-bottom: 2px solid var(--edge-soft);
  }
  .lrow:last-child {
    border-bottom: none;
  }
  .lnum {
    color: var(--ink-faint);
  }
  .status-completed .lnum {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .ltitle {
    font-weight: 700;
  }
  .lmeta,
  .lstate {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .lrow :global(.btn) {
    justify-self: end;
  }

  .extras {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin-bottom: 20px;
  }
  .badge-card,
  .job {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 22px 26px;
  }
  .badge-card h3,
  .job h3 {
    margin: 2px 0 4px;
  }
  .badge-card p,
  .job p {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .job-icon {
    font-size: 76px;
  }
  .grownups {
    padding: 18px 26px;
    font-size: var(--fs-small);
  }
  .grownups summary {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    font-family: var(--font-heading);
    font-weight: 600;
    color: var(--ink-soft);
  }
  .grownups[open] summary {
    margin-bottom: 12px;
  }
  .soon {
    text-align: center;
    padding: 60px;
    margin-top: 40px;
  }
  .big {
    font-size: 80px;
  }

  /* iPad held upright: Bit and the World's welcome sit under the title, not beside it. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .hero {
      grid-template-columns: auto minmax(0, 1fr);
    }
    .hero-text :global(.btn) {
      padding-block: 10px;
      line-height: 1.15;
      white-space: normal;
    }
    .intro {
      grid-column: 1 / -1;
      justify-self: center;
      max-width: 460px;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .hero {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
      min-height: 0;
      margin-bottom: 26px;
      padding: 14px;
      --ray-x: 50%;
      --ray-y: 20%;
    }
    .hero-art {
      justify-self: center;
    }
    .hero-art .emoji,
    :global([data-tier='2']) .hero-art .emoji {
      font-size: 104px;
    }
    .hero-text {
      justify-self: stretch;
      padding: 16px 18px 18px;
    }
    .hero-text :global(.btn) {
      width: 100%;
      min-height: 54px;
      padding-block: 10px;
      font-size: var(--fs-body);
      line-height: 1.15;
      white-space: normal;
    }
    /* The lessons become a path straight down the page. */
    .stones {
      flex-direction: column;
      align-items: stretch;
      gap: 16px;
    }
    .stones::before {
      top: 30px;
      bottom: 30px;
      left: 32px;
      right: auto;
      border-top: 0;
      border-left: 4px dashed var(--edge-quiet);
    }
    .stone {
      display: grid;
      grid-template-columns: 68px minmax(0, 1fr);
      gap: 0 14px;
      width: auto;
      text-align: left;
      justify-items: start;
    }
    .disc {
      grid-row: 1 / 3;
      width: 68px;
      height: 68px;
      font-size: 30px;
    }
    .s-title {
      align-self: end;
      font-size: var(--fs-body);
    }
    .s-meta {
      align-self: start;
    }
    .lrow {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 4px 12px;
      padding: 12px 14px;
    }
    .lnum {
      display: none;
    }
    .ltitle {
      grid-column: 1;
    }
    .lmeta {
      grid-row: 2;
    }
    .lrow > :global(:last-child) {
      grid-column: 2;
      grid-row: 1 / 3;
    }
    .extras {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
    }
    .badge-card,
    .job {
      gap: 16px;
      padding: 16px;
    }
    .badge-card > :global(:first-child),
    .job-icon {
      flex: none;
    }
    .job-icon {
      font-size: 60px;
    }
    .soon {
      padding: 32px 18px;
    }
  }
</style>
