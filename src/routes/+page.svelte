<!-- Who's exploring today? Big friendly profile cards; no passwords for kids. -->
<script lang="ts">
  import { base } from '$app/paths';
  import { LINES, voice } from '$lib/voice';
  import { onMount } from 'svelte';
  import { HERE } from '$lib/edition';
  import { goto } from '$lib/nav';
  import { api } from '$lib/api';
  import type { ProfileSummary } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Masthead from '$lib/components/Masthead.svelte';
  import Scene from '$lib/components/Scene.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { leaveProfile, selectProfile } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';

  let profiles = $state<ProfileSummary[] | null>(null);
  let hovered = $state<number | null>(null);

  onMount(() => {
    leaveProfile();
    setAccent(null);
    api.listProfiles().then((p) => {
      profiles = p;
      voice(p.length ? LINES.pickProfile : LINES.welcome);
    });
  });

  async function pick(id: number) {
    sfx.pop();
    await selectProfile(id);
    await goto('/home');
  }
</script>

<main class="picker page">
  <header class="top">
    <Masthead width={profiles?.length ? 430 : 330} />
    <ThemeToggle />
  </header>

  {#if profiles === null}
    <p class="loading">Loading…</p>
  {:else if profiles.length === 0}
    <section class="welcome panel-art fade-up">
      <Scene name="future" />
      <Bit size={330} mood="wave" hat={null} antenna={null} />
      <div class="welcome-text">
        <SpeechBubble>Hi! I'm Bit, a friendly robot made of code and drawings.</SpeechBubble>
        <SpeechBubble delay={500}>Let's set up your explorer profile and start learning about AI!</SpeechBubble>
        <div class="cta"><Button size="lg" href="/new">Let's start!</Button></div>
      </div>
    </section>
  {:else}
    <h1 class="fade-up">Who's exploring today?</h1>
    <ul class="profiles">
      {#each profiles as p, i (p.profile.id)}
        <li style="animation-delay: {i * 70}ms">
          <button
            class="profile"
            onclick={() => pick(p.profile.id)}
            onpointerenter={() => (hovered = p.profile.id)}
            onpointerleave={() => (hovered = null)}
            onfocus={() => (hovered = p.profile.id)}
            onblur={() => (hovered = null)}
          >
            <span class="bit-bg panel-art" style="--c: {p.profile.avatar.color}">
              <Bit size={142} color={p.profile.avatar.color} hat={p.profile.avatar.hat ?? null} antenna={p.profile.avatar.antenna ?? null} mood={hovered === p.profile.id ? 'wave' : 'idle'} upgraded={p.profile.tier === 2} />
            </span>
            <span class="id">
              <span class="nick">{p.profile.nickname}</span>
              <span class="rank"><span class="emoji">{p.rankIcon}</span> {p.profile.tier === 1 ? 'Explorer' : 'Innovator'} · {p.rankName}</span>
            </span>
          </button>
        </li>
      {/each}
      <li style="animation-delay: {profiles.length * 70}ms">
        <a class="profile add" href="{base}/new">
          <span class="plus" aria-hidden="true">+</span>
          <span class="nick">New explorer</span>
        </a>
      </li>
    </ul>
  {/if}

  <footer>
    <a href="{base}/grownups" class="grownups">For grown-ups</a>
    <span class="privacy">Everything stays {HERE}.</span>
  </footer>
</main>

<style>
  .picker {
    min-height: var(--screen-h);
    display: flex;
    flex-direction: column;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 0 12px;
  }
  h1 {
    text-align: center;
    margin: 4vh 0 30px;
  }
  .profiles {
    list-style: none;
    padding: 0;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 28px;
  }
  .profiles li {
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  /* Each explorer has a comic cover of their own: Bit in a burst of their colour. */
  .profile {
    display: flex;
    flex-direction: column;
    width: 244px;
    padding: 0;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow);
    color: inherit;
    text-align: center;
    text-decoration: none;
    overflow: hidden;
    cursor: pointer;
    transition:
      transform var(--dur) var(--ease-spring),
      box-shadow var(--dur);
  }
  .profile:hover,
  .profile:focus-visible {
    transform: translate(-3px, -6px) rotate(-1deg);
    box-shadow: var(--shadow-lg);
  }
  .bit-bg {
    display: grid;
    place-items: end center;
    height: 204px;
    padding-top: 16px;
    border-radius: 0;
  }
  .id {
    display: grid;
    gap: 3px;
    padding: 14px 12px 16px;
  }
  .nick {
    font-family: var(--font-display);
    font-size: var(--fs-h3);
    font-weight: var(--display-weight);
    line-height: 1.15;
  }
  .rank {
    color: var(--ink-soft);
    font-size: var(--fs-small);
    font-weight: 700;
  }
  .add {
    align-items: center;
    justify-content: center;
    gap: 14px;
    border-style: dashed;
    border-color: var(--ink-faint);
    background: color-mix(in srgb, var(--surface) 55%, transparent);
    box-shadow: none;
    min-height: 100%;
  }
  .plus {
    display: grid;
    place-items: center;
    width: 104px;
    height: 104px;
    border: var(--w-line) solid var(--edge);
    border-radius: 50%;
    background: var(--sun);
    color: #1b1838;
    box-shadow: var(--shadow-sm);
    font-family: var(--font-display);
    font-size: 66px;
    line-height: 1;
  }
  /* First run: a full comic cover. */
  .welcome {
    display: flex;
    align-items: end;
    justify-content: center;
    gap: 56px;
    min-height: min(560px, 68vh);
    margin-top: 18px;
    padding: 40px 48px 26px;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    --c: var(--sun);
    --ray-x: 30%;
  }
  .welcome-text {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 460px;
    align-self: center;
  }
  .cta {
    margin-top: 12px;
  }
  .loading {
    text-align: center;
    color: var(--ink-soft);
    margin-top: 20vh;
  }
  footer {
    margin-top: auto;
    padding-top: 48px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    color: var(--ink-faint);
    font-size: var(--fs-tiny);
  }
  .grownups {
    color: var(--ink-soft);
    font-weight: 700;
    font-size: var(--fs-small);
  }

  /* Phones. */
  @media (max-width: 640px) {
    .picker {
      min-height: var(--screen-h);
    }
    .top {
      gap: 10px;
    }
    .top :global(.masthead) {
      width: min(72vw, 300px);
      height: auto;
    }
    h1 {
      margin: 18px 0;
    }
    .profiles {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      width: 100%;
    }
    .profile {
      width: 100%;
      height: 100%;
    }
    .welcome {
      flex-direction: column-reverse;
      align-items: center;
      gap: 8px;
      min-height: 0;
      margin-top: 4px;
      padding: 18px 16px 0;
      --ray-x: 50%;
      --ray-y: 80%;
    }
    .welcome > :global(.bit) {
      width: 210px;
      height: auto;
    }
    .cta {
      text-align: center;
    }
    footer {
      padding-top: 26px;
      gap: 16px;
    }
  }
</style>
