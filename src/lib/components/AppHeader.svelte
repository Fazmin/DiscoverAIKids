<!-- Top bar for the map, module and badge pages: who is learning, points, and navigation. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { XpSummary } from '$lib/api/types';
  import { leaveProfile, pointsName, session } from '$lib/state/session.svelte';
  import Bit from './Bit.svelte';
  import Icon from './Icon.svelte';
  import ThemeToggle from './ThemeToggle.svelte';

  let { xp = null }: { xp?: XpSummary | null } = $props();

  const profile = $derived(session.profile);
  const tier = $derived(profile?.tier ?? 1);
  const progress = $derived.by(() => {
    if (!xp?.nextRank) return 1;
    const span = xp.nextRank.minXp - xp.rank.minXp;
    return span > 0 ? (xp.total - xp.rank.minXp) / span : 1;
  });

  function switchProfile() {
    leaveProfile();
    goto('/');
  }

  const links = $derived([
    { href: '/home', label: tier === 1 ? 'Map' : 'Labs', icon: tier === 1 ? 'map' : 'grid' },
    { href: '/badges', label: tier === 1 ? 'Stickers' : 'Trophies', icon: 'trophy' },
    { href: '/words', label: tier === 1 ? 'Words' : 'Glossary', icon: 'book' },
    { href: '/bit', label: 'Bit', icon: 'wand' },
    { href: '/me', label: 'Me', icon: 'settings' },
  ] as const);
</script>

{#if profile}
  <header class="app-header">
    <a class="who" href="/home" title="Home">
      <span class="avatar"><Bit size={44} color={profile.avatar.color} upgraded={tier === 2} /></span>
      <span class="who-text">
        <span class="name">{profile.nickname}</span>
        {#if xp}<span class="rank"><span class="emoji">{xp.rank.icon}</span> {xp.rank.name}</span>{/if}
      </span>
    </a>

    {#if xp}
      <div class="points" title={xp.nextRank ? `${xp.nextRank.minXp - xp.total} more to ${xp.nextRank.name}` : 'Top rank!'}>
        <span class="spark"><Icon name="sparkle" size={20} /></span>
        <span class="value">{xp.total}</span>
        <span class="unit">{pointsName(tier)}</span>
        <span class="meter" aria-hidden="true"><span style="width: {Math.round(progress * 100)}%"></span></span>
      </div>
    {/if}

    <nav aria-label="Main">
      {#each links as l}
        <a class={{ active: page.url.pathname.startsWith(l.href) }} href={l.href} aria-current={page.url.pathname.startsWith(l.href) ? 'page' : undefined}>
          <Icon name={l.icon} size={22} /><span>{l.label}</span>
        </a>
      {/each}
    </nav>

    <div class="end">
      <ThemeToggle />
      <button class="switch" onclick={switchProfile} aria-label="Switch explorer" title="Switch explorer">
        <Icon name="users" size={22} />
      </button>
    </div>
  </header>
{/if}

<style>
  .app-header {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 14px 0 18px;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 10px;
    color: inherit;
    text-decoration: none;
    min-width: 0;
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
    padding-top: 6px;
    flex: none;
  }
  .who-text {
    display: flex;
    flex-direction: column;
    line-height: 1.15;
  }
  .name {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
  }
  .rank {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    font-weight: 600;
  }
  .points {
    display: grid;
    grid-template-columns: auto auto auto;
    align-items: center;
    column-gap: 6px;
    padding: 8px 16px 10px;
    background: var(--surface);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
  }
  .spark {
    color: var(--sun-deep);
    display: inline-flex;
  }
  :global([data-theme='dark']) .spark {
    color: var(--sun);
  }
  .value {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
  }
  .unit {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    font-weight: 600;
  }
  .meter {
    grid-column: 1 / -1;
    height: 6px;
    margin-top: 6px;
    border-radius: 9px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, var(--sun), var(--coral));
    transition: width var(--dur-slow) var(--ease-out);
  }
  nav {
    display: flex;
    gap: 6px;
    margin-left: auto;
    padding: 6px;
    background: var(--surface);
    border-radius: var(--radius-pill);
    box-shadow: var(--shadow-sm);
  }
  nav a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 46px;
    padding: 0 18px;
    border-radius: var(--radius-pill);
    color: var(--ink-soft);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    text-decoration: none;
    transition: background var(--dur-fast), color var(--dur-fast);
  }
  nav a:hover {
    background: var(--surface-2);
    color: var(--ink);
  }
  nav a.active {
    background: var(--primary);
    color: var(--primary-ink);
  }
  .end {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .switch {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border: none;
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink-soft);
    box-shadow: var(--shadow-sm);
    cursor: pointer;
  }
  .switch:hover {
    color: var(--ink);
  }
  :global([data-tier='2']) nav,
  :global([data-tier='2']) .points,
  :global([data-tier='2']) .switch,
  :global([data-tier='2']) .avatar {
    box-shadow: none;
    border: 1px solid var(--line);
  }
  :global([data-tier='2']) nav,
  :global([data-tier='2']) nav a {
    border-radius: var(--radius-sm);
  }

  /* Narrower than any desktop window (an iPad held upright): the tabs get a row of their
     own, so nothing overlaps or runs off the edge. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .app-header {
      flex-wrap: wrap;
      row-gap: 12px;
    }
    .end {
      margin-left: auto;
    }
    nav {
      order: 3;
      flex-basis: 100%;
      margin-left: 0;
    }
    nav a {
      flex: 1;
      justify-content: center;
      padding: 0 10px;
    }
  }
</style>
