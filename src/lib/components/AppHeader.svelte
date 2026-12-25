<!-- Top bar for the map, module and badge pages: who is learning, points, and navigation. -->
<script lang="ts">
  import { base } from '$app/paths';
  import { goto } from '$lib/nav';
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

  const here = (href: string) => page.url.pathname.startsWith(base + href);
  const links = $derived([
    { href: '/home', label: tier === 1 ? 'Map' : 'Labs', icon: tier === 1 ? '🗺️' : '🧪' },
    { href: '/badges', label: tier === 1 ? 'Stickers' : 'Trophies', icon: '🏆' },
    { href: '/words', label: tier === 1 ? 'Words' : 'Glossary', icon: '📖' },
    { href: '/bit', label: 'Bit', icon: '🤖' },
    { href: '/me', label: 'Me', icon: '⚙️' },
  ] as const);
</script>

{#if profile}
  <div class="bar">
    <header class="app-header">
      <a class="who" href="{base}/home" title="Home">
        <span class="avatar"><Bit size={44} color={profile.avatar.color} upgraded={tier === 2} /></span>
        <span class="who-text">
          <span class="name">{profile.nickname}</span>
          {#if xp}<span class="rank"><span class="emoji">{xp.rank.icon}</span> {xp.rank.name}</span>{/if}
        </span>
      </a>

      {#if xp}
        <div class="points" title={xp.nextRank ? `${xp.nextRank.minXp - xp.total} more to ${xp.nextRank.name}` : 'Top rank!'}>
          <span class="spark emoji" aria-hidden="true">⭐</span>
          <span class="value">{xp.total}</span>
          <span class="unit">{pointsName(tier)}</span>
          <span class="meter" aria-hidden="true"><span style="width: {Math.round(progress * 100)}%"></span></span>
        </div>
      {/if}

      <nav aria-label="Main">
        {#each links as l}
          <a class={{ active: here(l.href) }} href="{base}{l.href}" aria-current={here(l.href) ? 'page' : undefined}>
            <span class="emoji pic" aria-hidden="true">{l.icon}</span><span>{l.label}</span>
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
  </div>
{/if}

<style>
  /* One row needs a fixed part (485px of icons and gaps) plus a part that grows with the
     text size. 60em is set to exactly that sum, so the container query below moves the tabs
     to their own row just when they would no longer fit, at any window or text size. */
  .bar {
    container-type: inline-size;
    font-size: calc((485px + 31.6 * var(--fs-small)) / 60);
  }
  :global([data-tier='2']) .bar {
    font-size: calc((485px + 33.6 * var(--fs-small)) / 60);
  }
  .app-header {
    display: flex;
    font-size: var(--fs-body);
    align-items: center;
    gap: 14px;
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
    box-shadow: var(--pop-sm);
    overflow: hidden;
    padding-top: 6px;
    flex: none;
  }
  .who-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;
  }
  .name,
  .rank {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: var(--fs-body);
  }
  .rank {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    font-weight: 600;
  }
  .points,
  nav,
  .end {
    flex: none;
  }
  .points {
    display: grid;
    grid-template-columns: auto auto auto;
    align-items: center;
    column-gap: 6px;
    padding: 8px 16px 10px;
    background: var(--surface);
    border-radius: var(--radius);
    box-shadow: var(--pop-sm);
  }
  .spark {
    color: var(--sun-deep);
    display: inline-flex;
  }
  :global([data-theme='dark']) .spark {
    color: var(--sun);
  }
  .value {
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: var(--fs-body);
  }
  .unit {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    font-weight: 600;
  }
  .meter {
    grid-column: 1 / -1;
    height: 10px;
    margin-top: 5px;
    border: 1.5px solid var(--edge-quiet);
    border-radius: 9px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--coral);
    transition: width var(--dur-slow) var(--ease-out);
  }
  nav {
    display: flex;
    gap: 6px;
    margin-left: auto;
    padding: 6px;
    background: var(--surface);
    border-radius: var(--radius-pill);
    box-shadow: var(--pop-sm);
  }
  nav a {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 46px;
    padding: 0 13px;
    border-radius: var(--radius-pill);
    color: var(--ink-soft);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    text-decoration: none;
    transition: background var(--dur-fast), color var(--dur-fast);
  }
  .pic {
    font-size: 1.35em;
    transition: transform var(--dur) var(--ease-spring);
  }
  nav a:hover .pic,
  nav a.active .pic {
    transform: rotate(-8deg) scale(1.12);
  }
  nav a:hover {
    background: var(--surface-2);
    color: var(--ink);
  }
  nav a.active {
    background: var(--sun);
    color: #1b1838;
    box-shadow: 0 0 0 var(--w-thin) var(--edge-quiet);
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
    box-shadow: var(--pop-sm);
    cursor: pointer;
  }
  .switch:hover {
    color: var(--ink);
  }
  :global([data-tier='2']) nav,
  :global([data-tier='2']) .points,
  :global([data-tier='2']) .switch,
  :global([data-tier='2']) .avatar {
    box-shadow: var(--shadow-sm);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  :global([data-tier='2']) nav,
  :global([data-tier='2']) nav a {
    border-radius: var(--radius-sm);
  }

  /* An iPad held upright, or very large text: the tabs get a row of their own, so nothing
     overlaps or runs off the edge. */
  @container (max-width: 60em) {
    .app-header {
      flex-wrap: wrap;
      row-gap: 12px;
    }
    .end {
      margin-left: auto;
    }
    nav {
      order: 3;
      flex: 1 1 100%;
      margin-left: 0;
    }
    nav a {
      flex: 1;
      justify-content: center;
      padding: 0 10px;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    /* The tabs move to the bottom of the screen, where thumbs are. */
    .bar {
      container-type: normal;
    }
    .app-header {
      gap: 10px;
      padding: 4px 0 12px;
    }
    .who {
      flex: 1;
    }
    .avatar {
      width: 48px;
      height: 48px;
    }
    .points {
      padding: 6px 12px 8px;
    }
    .meter {
      height: 7px;
      margin-top: 3px;
    }
    .end :global(.toggle) {
      display: none; /* it's on the Me page */
    }
    nav {
      position: fixed;
      inset: auto 0 0;
      z-index: 20;
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 2px;
      margin: 0;
      padding: 5px 6px calc(5px + env(safe-area-inset-bottom));
      border-radius: 0;
      box-shadow: 0 calc(-1 * var(--w-thin)) 0 var(--edge-quiet);
    }
    :global([data-tier='2']) nav {
      border: 0;
      border-radius: 0;
      box-shadow: 0 -1px 0 var(--edge-quiet);
    }
    nav a {
      flex-direction: column;
      justify-content: center;
      gap: 1px;
      min-height: 52px;
      padding: 3px 2px;
      border-radius: 12px;
      font-size: 13px;
      line-height: 1.15;
    }
    .pic {
      font-size: 24px;
    }
  }
</style>
