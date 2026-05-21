<!-- Home: the adventure map (Explorers) or mission control (Innovators). -->
<script lang="ts">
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

  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const id = profileId;
    if (!id) return;
    setAccent(null);
    api.getTierMap(id).then((m) => (map = m));
  });

  const profile = $derived(session.profile);
  const current = $derived(map?.modules.find((m) => m.id === map?.currentModuleId) ?? null);
  const greeting = $derived.by(() => {
    if (!map || !profile) return '';
    const c = map.continueLesson;
    if (!c && quizReady) return `Hi ${profile.nickname}! You finished every lesson in ${quizReady.title}. Ready for the quiz?`;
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
  const electivesDone = $derived(electives.filter((m) => m.status === 'completed' || m.status === 'mastered').length);
</script>

{#if profile && map}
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
              {/if}
            </div>
          </div>
        </div>
        <a class="stickers card" href="/badges">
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

      <AdventureMap {map} avatarColor={profile.avatar.color} />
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
          {:else if map.modules.some((m) => m.status === 'completed' || m.status === 'mastered')}
            <span class="eyebrow">All caught up</span>
            <h2>You've finished every Lab that's ready.</h2>
            <p class="muted">New Labs are on the way. Try a quiz again for three stars.</p>
          {:else}
            <span class="eyebrow">Coming soon</span>
            <h2>Your first Labs are being built.</h2>
            <p class="muted">Check back soon to start experimenting.</p>
          {/if}
          <div class="bit-tip"><Bit size={92} mood="idle" color={profile.avatar.color} upgraded /></div>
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
            <a href="/badges" class="small">Open trophy case →</a>
          </div>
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
  .continue h2 {
    margin: 6px 0 4px;
  }
  .continue :global(.btn) {
    margin-top: 10px;
  }
  .bit-tip {
    position: absolute;
    right: 24px;
    bottom: -8px;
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
    font-family: var(--font-heading);
    font-size: var(--fs-h3);
    font-weight: 500;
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
</style>
