<!-- Who's exploring today? Big friendly profile cards; no passwords for kids. -->
<script lang="ts">
  import { LINES, voice } from '$lib/voice';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '$lib/api';
  import type { ProfileSummary } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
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
    <div class="brand">
      <span class="logo"><Bit size={46} hat={null} antenna={null} /></span>
      <span class="name">Discover <b>AI</b></span>
    </div>
    <ThemeToggle />
  </header>

  {#if profiles === null}
    <p class="loading">Loading…</p>
  {:else if profiles.length === 0}
    <section class="welcome fade-up">
      <Bit size={260} mood="wave" hat={null} antenna={null} />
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
            <span class="bit-bg" style="--c: {p.profile.avatar.color}">
              <Bit size={120} color={p.profile.avatar.color} hat={p.profile.avatar.hat ?? null} antenna={p.profile.avatar.antenna ?? null} mood={hovered === p.profile.id ? 'wave' : 'idle'} upgraded={p.profile.tier === 2} />
            </span>
            <span class="nick">{p.profile.nickname}</span>
            <span class="chip"><span class="emoji">{p.rankIcon}</span> {p.profile.tier === 1 ? 'Explorer' : 'Innovator'} · {p.rankName}</span>
          </button>
        </li>
      {/each}
      <li style="animation-delay: {profiles.length * 70}ms">
        <a class="profile add" href="/new">
          <span class="plus" aria-hidden="true">+</span>
          <span class="nick">New explorer</span>
        </a>
      </li>
    </ul>
  {/if}

  <footer>
    <a href="/grownups" class="grownups">For grown-ups</a>
    <span class="privacy">Everything stays on this computer.</span>
  </footer>
</main>

<style>
  .picker {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 0 12px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .logo {
    display: grid;
    place-items: center;
    width: 60px;
    height: 60px;
    padding-top: 6px;
    border-radius: 50%;
    background: var(--surface);
    box-shadow: var(--shadow-sm);
  }
  .name {
    font-family: var(--font-heading);
    font-size: var(--fs-h3);
    font-weight: 500;
  }
  .name b {
    color: var(--primary);
    font-weight: 600;
  }
  h1 {
    text-align: center;
    margin: 6vh 0 36px;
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
  .profile {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    width: 230px;
    padding: 24px 18px 22px;
    border: none;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow);
    color: inherit;
    text-decoration: none;
    cursor: pointer;
    transition:
      transform var(--dur) var(--ease-spring),
      box-shadow var(--dur);
  }
  .profile:hover,
  .profile:focus-visible {
    transform: translateY(-6px) rotate(-1deg);
    box-shadow: var(--shadow-lg);
  }
  .bit-bg {
    display: grid;
    place-items: center;
    width: 160px;
    height: 160px;
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--c) 22%, var(--surface)) 0%, color-mix(in srgb, var(--c) 8%, var(--surface)) 70%);
    padding-top: 10px;
  }
  .nick {
    font-family: var(--font-heading);
    font-size: var(--fs-h3);
    font-weight: 600;
  }
  .add {
    justify-content: center;
    border: 3px dashed var(--line);
    background: transparent;
    box-shadow: none;
    min-height: 100%;
  }
  .plus {
    display: grid;
    place-items: center;
    width: 110px;
    height: 110px;
    border-radius: 50%;
    background: var(--primary-soft);
    color: var(--primary);
    font-family: var(--font-heading);
    font-size: 70px;
    line-height: 1;
  }
  .welcome {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 40px;
    margin-top: 8vh;
  }
  .welcome-text {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 460px;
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
</style>
