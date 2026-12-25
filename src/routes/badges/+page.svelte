<!-- The sticker album (Explorers) or trophy case (Innovators). Unearned badges show how to earn them. -->
<script lang="ts">
  import { LINES, lineFor, voice } from '$lib/voice';
  import { api } from '$lib/api';
  import type { BadgeAlbum, BadgeCategory, TierMap } from '$lib/api/types';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import BadgeIcon from '$lib/components/BadgeIcon.svelte';
  import SkillTree from '$lib/components/SkillTree.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { session } from '$lib/state/session.svelte';

  requireProfile();

  let album = $state<BadgeAlbum | null>(null);
  let map = $state<TierMap | null>(null);
  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const pid = profileId;
    if (!pid) return;
    setAccent(null);
    api.listBadges(pid).then((a) => {
      album = a;
      if (a.tier === 1) voice(LINES.stickers);
    });
    if (session.profile?.tier === 2) api.getTierMap(pid).then((m) => (map = m));
  });

  const tier = $derived(album?.tier ?? 1);
  const groups: { key: BadgeCategory; t1: string; t2: string }[] = [
    { key: 'module', t1: 'World stickers', t2: 'Lab badges' },
    { key: 'skill', t1: 'Skill stickers', t2: 'Skills' },
    { key: 'curiosity', t1: 'Curious stickers', t2: 'Curiosity' },
    { key: 'steady', t1: 'Steady stickers', t2: 'Consistency' },
    { key: 'surprise', t1: 'Surprise stickers', t2: 'Hidden badges' },
  ];
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
</script>

{#if album}
  <div class="page">
    <AppHeader />
    <header class="head fade-up">
      <h1>{tier === 1 ? 'My Sticker Album' : 'Trophy case'}</h1>
      <p class="count"><b>{album.earned}</b> of {album.total} {tier === 1 ? 'stickers collected' : 'badges earned'}</p>
      <div class="meter" aria-hidden="true"><span style="width: {(album.earned / Math.max(1, album.total)) * 100}%"></span></div>
    </header>

    {#if tier === 2 && map}
      <section class="group tree-sec fade-up">
        <h2>Skill tree</h2>
        <SkillTree modules={map.modules} />
      </section>
    {/if}

    {#each groups as g}
      {const list = $derived(album.badges.filter((b) => b.category === g.key))}
      {#if list.length}
        <section class="group">
          <h2>{tier === 1 ? g.t1 : g.t2}</h2>
          <ul class={['grid', `tier-${tier}`]}>
            {#each list as b, i (b.id)}
              <li class={['badge-card', { earned: !!b.earnedAt }]} style="--tilt: {[-3, 2, -1.5, 3, -2.5, 1][i % 6]}deg">
                <BadgeIcon icon={b.icon} color={b.color} size={tier === 1 ? 96 : 72} earned={!!b.earnedAt} label={b.name} />
                <span class="name">{b.name}</span>
                <span class="desc">{b.description}</span>
                {#if b.earnedAt}<span class="date">Earned {fmt(b.earnedAt)}</span>{/if}
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    {/each}
  </div>
{/if}

<style>
  .head {
    margin: 10px 0 24px;
  }
  .head h1 {
    margin-bottom: 4px;
  }
  .count {
    color: var(--ink-soft);
    margin: 0 0 10px;
  }
  .meter {
    max-width: 420px;
    height: 14px;
    border-radius: 9px;
    background: var(--surface);
    box-shadow: inset 0 0 0 var(--w-thin) var(--edge-quiet);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, var(--sun), var(--coral));
  }
  .group {
    margin-bottom: 28px;
  }
  .group h2 {
    font-size: var(--fs-h3);
  }
  .grid {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 16px;
  }
  .grid.tier-2 {
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  }
  .badge-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 6px;
    padding: 20px 14px 18px;
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--surface) 55%, transparent);
    border: 2px dashed var(--ink-faint);
  }
  .badge-card.earned {
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    box-shadow: var(--shadow-sm);
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .name {
    font-family: var(--font-heading);
    font-weight: 600;
    margin-top: 4px;
  }
  .desc {
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
    line-height: 1.35;
  }
  .date {
    font-size: var(--fs-tiny);
    font-weight: 700;
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .tier-2 .badge-card {
    border-radius: var(--radius);
  }
  /* Explorers: earned stickers sit a little crooked, as if stuck in by hand. */
  .tier-1 .badge-card.earned :global(.badge) {
    transform: rotate(var(--tilt));
    transition: transform var(--dur) var(--ease-spring);
  }
  .tier-1 .badge-card.earned:hover :global(.badge) {
    transform: rotate(0deg) scale(1.06);
  }

  /* Phones. */
  @media (max-width: 640px) {
    .grid,
    .grid.tier-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .badge-card {
      padding: 14px 8px;
    }
  }
</style>
