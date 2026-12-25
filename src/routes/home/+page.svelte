<!-- Home: the adventure map (Explorers) or mission control (Innovators). -->
<script lang="ts">
  import { base } from '$app/paths';
  import { LINES, lineFor, voice } from '$lib/voice';
  import { api } from '$lib/api';
  import type { TierMap } from '$lib/api/types';
  import AdventureMap from '$lib/components/AdventureMap.svelte';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import BadgeIcon from '$lib/components/BadgeIcon.svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import LabCard from '$lib/components/LabCard.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { pointsName, session } from '$lib/state/session.svelte';

  requireProfile();

  let map = $state<TierMap | null>(null);
  let due = $state(0);

  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const id = profileId;
    if (!id) return;
    setAccent(null);
    api.getTierMap(id).then((m) => {
      map = m;
      if (m.tier === 1) voice(spokenGreeting(m));
    });
    api.reviewStatus(id).then((r) => (due = r.due));
  });

  const passedWorlds = $derived(map?.modules.filter((m) => m.status === 'mastered').length ?? 0);

  const profile = $derived(session.profile);
  const current = $derived(map?.modules.find((m) => m.id === map?.currentModuleId) ?? null);
  /** What Bit says aloud on the map: like the greeting, but without the child's name. */
  function spokenGreeting(m: TierMap): string[] {
    const c = m.continueLesson;
    const here = m.modules.find((x) => x.id === m.currentModuleId);
    const ready = m.modules.find((x) => x.status === 'completed');
    if (!c && ready) return [lineFor.quizReady(ready.title)];
    if (!c && m.modules.length && m.modules.every((x) => x.status === 'mastered')) return [LINES.allWorlds];
    if (!c) return [LINES.allExplored];
    const first = c.lessonNumber === 1 && here?.status === 'available';
    return [first ? lineFor.greetStart(c.moduleNumber, c.moduleTitle) : lineFor.greetContinue(c.moduleNumber, c.moduleTitle), LINES.homeHint];
  }

  const greeting = $derived.by(() => {
    if (!map || !profile) return '';
    const c = map.continueLesson;
    if (!c && quizReady) return `Hi ${profile.nickname}! You finished every lesson in ${quizReady.title}. Ready for the quiz?`;
    if (!c && map.tier === 1 && map.modules.length > 0 && map.modules.every((m) => m.status === 'mastered'))
      return `Hi ${profile.nickname}! You passed every World. You're an Explorer Graduate!`;
    if (!c) return `Hi ${profile.nickname}! You've explored everything that's ready so far. Amazing!`;
    const title = /[.!?]$/.test(c.moduleTitle) ? c.moduleTitle : `${c.moduleTitle}.`;
    if (c.lessonNumber === 1 && current?.status === 'available')
      return `Hi ${profile.nickname}! World ${c.moduleNumber} is waiting for you: ${title}`;
    return `Welcome back, ${profile.nickname}! Let's keep going in World ${c.moduleNumber}: ${title}`;
  });
  // A module whose lessons are all done but whose quiz isn't passed yet.
  const quizReady = $derived(map?.modules.find((m) => m.status === 'completed') ?? null);
  const quizLabel = $derived(quizReady ? (quizReady.number <= 12 && map?.tier === 1 ? `World ${quizReady.number}` : `Lab ${String(quizReady.number).padStart(2, '0')}`) : '');
  const core = $derived(map?.modules.filter((m) => m.kind === 'core' || m.kind === 'capstone') ?? []);
  const electives = $derived(map?.modules.filter((m) => m.kind === 'elective') ?? []);
  const electivesMastered = $derived(map?.modules.filter((m) => m.kind === 'elective' && m.status === 'mastered').length ?? 0);
  const electivesDone = $derived(electives.filter((m) => m.status === 'completed' || m.status === 'mastered').length);
</script>

{#if profile && map}
  {#if map.tier === 2 && profile.avatar.map}<div class="backdrop {profile.avatar.map}" aria-hidden="true"></div>{/if}
  <div class="page">
    <AppHeader xp={map.xp} />

    {#if map.tier === 1}
      <section class="hero fade-up">
        <div class="guide">
          <Bit size={150} mood="wave" color={profile.avatar.color} />
          <div class="say">
            <SpeechBubble>{greeting}</SpeechBubble>
            <div class="go">
              {#if map.continueLesson}
                <Button size="lg" href="/lesson/{map.continueLesson.lessonId}">
                  <Icon name="play" size={20} />
                  {map.continueLesson.lessonNumber === 1 && current?.status === 'available' ? 'Start' : 'Continue'}: {map.continueLesson.lessonTitle}
                </Button>
              {/if}
              {#if quizReady}
                <Button size={map.continueLesson ? 'md' : 'lg'} variant="sun" href="/quiz/{quizReady.id}-quiz">
                  <Icon name="star" size={20} /> {quizLabel} quiz
                </Button>
              {:else if !map.continueLesson && passedWorlds === map.modules.length}
                <Button size="lg" variant="sun" href="/graduation"><Icon name="flag" size={20} /> My certificate</Button>
              {/if}
            </div>
          </div>
        </div>
        <a class="stickers card" href="{base}/badges">
          {#if map.latestBadge}
            <BadgeIcon icon={map.latestBadge.icon} color={map.latestBadge.color} size={64} />
          {:else}
            <BadgeIcon icon="⭐" color="#FFC23D" size={64} earned={false} />
          {/if}
          <span>
            <b>{map.badgesEarned}</b> {map.badgesEarned === 1 ? 'sticker' : 'stickers'}
            <small>{map.latestBadge ? `Newest: ${map.latestBadge.name}` : 'Earn your first one!'}</small>
          </span>
        </a>
      </section>

      {#if due > 0}
        <a class="boost card fade-up" href="{base}/review">
          <span class="boost-icon emoji" aria-hidden="true">⚡</span>
          <span class="boost-text">
            <b>Memory Boost</b>
            <small>{Math.min(3, due)} quick {Math.min(3, due) === 1 ? 'question' : 'questions'} from Worlds you finished. Help the ideas stick!</small>
          </span>
          <span class="boost-go"><Icon name="next" size={26} /></span>
        </a>
      {/if}

      <AdventureMap {map} avatarColor={profile.avatar.color} theme={profile.avatar.map ?? null} />

      <a class={['grad card', { ready: passedWorlds === map.modules.length }]} href="{base}/graduation">
        <span class="grad-flag emoji" aria-hidden="true">🎓</span>
        <span class="grad-text">
          <b>Explorer Graduation</b>
          <small>{passedWorlds === map.modules.length ? 'You passed every World! Open your certificate.' : `Pass every World's quiz to graduate · ${passedWorlds} of ${map.modules.length} done`}</small>
        </span>
        <span class="grad-meter" aria-hidden="true"><span style="width: {(passedWorlds / Math.max(1, map.modules.length)) * 100}%"></span></span>
      </a>
    {:else}
      <section class="mc-top fade-up">
        <div class="continue card">
          {#if map.continueLesson}
            {const c = $derived(map.continueLesson)}
            <span class="eyebrow">Continue · Lab {String(c.moduleNumber).padStart(2, '0')}</span>
            <h2>{c.moduleTitle}</h2>
            <p class="muted">Lesson {c.lessonNumber} of {c.lessonCount}: {c.lessonTitle}</p>
            <Button href="/lesson/{c.lessonId}"><Icon name="play" size={18} /> {c.lessonNumber === 1 && current?.status === 'available' ? 'Start lab' : 'Resume'}</Button>
          {:else if quizReady}
            <span class="eyebrow">Quiz ready · {quizLabel}</span>
            <h2>{quizReady.title}</h2>
            <p class="muted">Lessons done. Score 80% on first tries to earn the {quizReady.badge.name} badge.</p>
            <Button variant="sun" href="/quiz/{quizReady.id}-quiz"><Icon name="star" size={18} /> Take the quiz</Button>
          {:else if map.modules.find((m) => m.kind === 'capstone')?.status === 'mastered'}
            <span class="eyebrow">AI Innovator</span>
            <h2>You've finished the course, capstone and all.</h2>
            <p class="muted">Your Innovator Certificate is ready. Any Lab is open to revisit, and quizzes can be retaken for three stars.</p>
            <Button href="/graduation"><Icon name="flag" size={18} /> My certificate</Button>
          {:else if map.modules.some((m) => m.status === 'completed' || m.status === 'mastered')}
            <span class="eyebrow">All caught up</span>
            <h2>You've finished every Lab that's open.</h2>
            <p class="muted">Try a quiz again for three stars, or explore another elective.</p>
          {:else}
            <span class="eyebrow">Coming soon</span>
            <h2>Your first Labs are being built.</h2>
            <p class="muted">Check back soon to start experimenting.</p>
          {/if}
          <div class="bit-tip"><Bit size={150} mood="idle" color={profile.avatar.color} upgraded /></div>
        </div>
        <div class="stats card">
          <div class="stat">
            <span class="eyebrow">Rank</span>
            <span class="big"><span class="emoji">{map.xp.rank.icon}</span> {map.xp.rank.name}</span>
            <span class="muted small">{map.xp.nextRank ? `${map.xp.nextRank.minXp - map.xp.total} ${pointsName(2)} to ${map.xp.nextRank.name}` : 'Top rank reached'}</span>
          </div>
          <div class="stat">
            <span class="eyebrow">Badges</span>
            <span class="big">{map.badgesEarned}</span>
            <a href="{base}/badges" class="small">Open trophy case →</a>
          </div>
          <a class="stat cert-stat" href="{base}/graduation">
            <span class="eyebrow">Innovator Certificate</span>
            <span class="small">{map.modules.filter((m) => m.kind === 'core' && m.status === 'mastered').length} of {map.modules.filter((m) => m.kind === 'core').length} core · {electivesMastered >= 3 ? `${electivesMastered} electives` : `${electivesMastered} of 3 electives`} · capstone {map.modules.find((m) => m.kind === 'capstone')?.status === 'mastered' ? '✓' : 'to do'} →</span>
          </a>
          {#if due > 0}
            <a class="stat review-stat" href="{base}/review">
              <span class="eyebrow"><Icon name="bolt" size={14} /> Memory Boost</span>
              <span class="small">{Math.min(3, due)} questions due · keep ideas fresh →</span>
            </a>
          {/if}
        </div>
      </section>

      <section class="track">
        <div class="track-head">
          <h3>Core track</h3>
          <span class="muted small">Required Labs, in order</span>
        </div>
        <div class="grid">
          {#each core as m (m.id)}<LabCard {m} current={m.id === map.currentModuleId} />{/each}
        </div>
      </section>

      <section class="track">
        <div class="track-head">
          <h3>Electives</h3>
          <span class="muted small">Choose at least 3 · {electivesDone} done · they open after Lab 5</span>
        </div>
        <div class="grid">
          {#each electives as m (m.id)}<LabCard {m} current={m.id === map.currentModuleId} />{/each}
        </div>
      </section>
    {/if}
  </div>
{/if}

<style>
  /* Innovators' unlockable mission-control backdrops (Bit's workshop). */
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: -1;
    pointer-events: none;
  }
  .backdrop-blueprint {
    background:
      linear-gradient(color-mix(in srgb, #3fb8e8 16%, transparent) 1px, transparent 1px) 0 0 / 28px 28px,
      linear-gradient(90deg, color-mix(in srgb, #3fb8e8 16%, transparent) 1px, transparent 1px) 0 0 / 28px 28px,
      color-mix(in srgb, #1d4f91 12%, var(--bg));
  }
  .backdrop-circuit {
    background:
      repeating-linear-gradient(90deg, transparent 0 58px, color-mix(in srgb, #2bb673 18%, transparent) 58px 60px),
      repeating-linear-gradient(0deg, transparent 0 74px, color-mix(in srgb, #2bb673 12%, transparent) 74px 76px),
      color-mix(in srgb, #0f3d2e 10%, var(--bg));
  }
  .backdrop-night {
    background:
      radial-gradient(60% 50% at 80% 0%, rgb(143 140 255 / 0.25), transparent 70%),
      radial-gradient(50% 40% at 0% 100%, rgb(63 184 232 / 0.18), transparent 70%),
      color-mix(in srgb, #141a3a 14%, var(--bg));
  }
  .hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    margin: 4px 0 26px;
  }
  .guide {
    display: flex;
    align-items: center;
    gap: 20px;
  }
  .say {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 560px;
  }
  .go {
    padding-left: 6px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .stickers {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px 24px 16px 16px;
    color: inherit;
    text-decoration: none;
    transition: transform var(--dur) var(--ease-spring);
  }
  .stickers:hover {
    transform: translateY(-3px) rotate(-1deg);
  }
  .stickers span {
    display: flex;
    flex-direction: column;
    font-family: var(--font-heading);
    font-size: var(--fs-body);
  }
  .stickers small {
    font-family: var(--font-body);
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }

  .boost,
  .grad {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 14px 22px 14px 14px;
    color: inherit;
    text-decoration: none;
    transition: transform var(--dur) var(--ease-spring);
  }
  .boost {
    margin: 0 0 18px;
    background: linear-gradient(104deg, var(--sun) 0 108px, var(--surface) 108.5px);
  }
  .boost:hover,
  .grad:hover {
    transform: translateY(-2px);
  }
  .boost-icon,
  .grad-flag {
    flex: none;
    padding: 2px 4px;
    font-size: 58px;
  }
  .boost-text,
  .grad-text {
    display: flex;
    flex-direction: column;
    flex: 1;
    padding-left: 18px;
    font-family: var(--font-display);
    font-size: calc(var(--fs-body) * 1.05);
  }
  .boost-text b,
  .grad-text b {
    font-weight: var(--display-weight);
  }
  .boost-text small,
  .grad-text small {
    font-family: var(--font-body);
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .boost-go {
    color: var(--ink-soft);
  }
  .grad {
    margin: 22px 0 8px;
  }
  .grad {
    background: linear-gradient(104deg, var(--sky) 0 108px, var(--surface) 108.5px);
  }
  .grad-meter {
    width: 220px;
    height: 16px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 9px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .grad-meter span {
    display: block;
    height: 100%;
    background: var(--mint);
    border-radius: inherit;
  }
  .cert-stat,
  .review-stat {
    grid-column: 1 / -1;
    color: inherit;
    text-decoration: none;
  }
  .mc-top {
    display: grid;
    grid-template-columns: 1.7fr 1fr;
    gap: 20px;
    margin: 4px 0 30px;
  }
  .continue {
    position: relative;
    padding: 26px 28px;
    overflow: hidden;
  }
  /* A slanted splash of the current Lab's colour behind Bit. */
  .continue::before {
    content: '';
    position: absolute;
    inset: 0 0 0 auto;
    width: 250px;
    --dot: rgb(27 24 56 / 0.2);
    background: var(--halftone), var(--sun);
    clip-path: polygon(26% 0, 100% 0, 100% 100%, 0 100%);
  }
  .continue > :global(*) {
    position: relative;
  }
  .continue > :global(:not(.bit-tip)) {
    max-width: calc(100% - 230px);
  }
  .continue h2 {
    margin: 6px 0 4px;
  }
  .continue :global(.btn) {
    margin-top: 10px;
  }
  .continue .bit-tip {
    position: absolute;
    right: 26px;
    bottom: -14px;
  }
  .stats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    padding: 22px 24px;
  }
  .stat {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .big {
    font-family: var(--font-display);
    font-size: var(--fs-h3);
    font-weight: var(--display-weight);
  }
  .muted {
    color: var(--ink-soft);
  }
  .small {
    font-size: var(--fs-tiny);
  }
  .track {
    margin-bottom: 28px;
  }
  .track-head {
    display: flex;
    align-items: baseline;
    gap: 14px;
    margin-bottom: 12px;
  }
  .track-head h3 {
    margin: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
    gap: 14px;
  }

  /* iPad held upright: the sticker card goes under Bit instead of off the edge. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .hero {
      flex-wrap: wrap;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .hero {
      gap: 14px;
      margin-bottom: 18px;
    }
    .guide {
      gap: 14px;
      width: 100%;
    }
    .guide > :global(.bit) {
      flex: none;
      width: 96px;
      height: auto;
    }
    .say {
      flex: 1;
      min-width: 0;
    }
    .say :global(.bubble) {
      padding: 12px 16px;
      font-size: var(--fs-body);
    }
    .say :global(.btn) {
      width: 100%;
      min-height: 52px;
      height: auto;
      padding-block: 10px;
      line-height: 1.15;
      white-space: normal;
    }
    .go {
      padding-left: 0;
    }
    .stickers {
      width: 100%;
      padding: 10px 14px;
    }
    .boost,
    .grad {
      background: linear-gradient(104deg, var(--sun) 0 76px, var(--surface) 76.5px);
      gap: 8px;
      padding: 12px 14px 12px 8px;
    }
    .grad {
      background: linear-gradient(104deg, var(--sky) 0 76px, var(--surface) 76.5px);
    }
    .boost-icon,
    .grad-flag {
      font-size: 42px;
    }
    .grad-meter {
      display: none;
    }
    .mc-top {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
      margin-bottom: 24px;
    }
    .continue {
      padding: 20px 18px;
    }
    .continue::before {
      width: 120px;
    }
    .continue > :global(:not(.bit-tip)) {
      max-width: calc(100% - 104px);
    }
    .continue :global(.btn) {
      max-width: none;
    }
    .continue .bit-tip {
      right: 10px;
      bottom: auto;
      top: 18px;
    }
    .bit-tip :global(.bit) {
      width: 90px;
      height: auto;
    }
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .track-head {
      flex-wrap: wrap;
      gap: 2px 12px;
    }
  }
</style>
