<script lang="ts">
  // Fonts are bundled (offline) and limited to the Latin subset to keep the app small.
  import '@fontsource/fredoka/latin-400.css';
  import '@fontsource/fredoka/latin-500.css';
  import '@fontsource/fredoka/latin-600.css';
  import '@fontsource/andika/latin-400.css';
  import '@fontsource/andika/latin-700.css';
  import '@fontsource/lexend/latin-400.css';
  import '@fontsource/lexend/latin-500.css';
  import '@fontsource/lexend/latin-600.css';
  import '@fontsource/atkinson-hyperlegible/latin-400.css';
  import '@fontsource/atkinson-hyperlegible/latin-700.css';
  // Comic lettering: titles (one face per age group), speech and sound effects.
  import '@fontsource/lilita-one/latin-400.css';
  import '@fontsource/londrina-solid/latin-900.css';
  import '@fontsource/comic-neue/latin-700.css';
  import '@fontsource/bangers/latin-400.css';
  import '$lib/design/comic-emoji.css';
  import '$lib/design/tokens.css';
  import '$lib/design/base.css';

  import { onMount } from 'svelte';
  import { beforeNavigate } from '$app/navigation';
  import { base } from '$app/paths';
  import { goto } from '$lib/nav';
  import Bit from '$lib/components/Bit.svelte';
  import BreakReminder from '$lib/components/BreakReminder.svelte';
  import Button from '$lib/components/Button.svelte';
  import Captions from '$lib/components/Captions.svelte';
  import Celebration from '$lib/components/Celebration.svelte';
  import Intro from '$lib/components/Intro.svelte';
  import { playAsMedia } from '$lib/audio-output';
  import { applyAppearance, isTauri } from '$lib/state/appearance';
  import { WEB } from '$lib/edition';
  import { narration, stopSpeaking } from '$lib/narration.svelte';
  import { initSession, session } from '$lib/state/session.svelte';
  import { fitViewport } from '$lib/state/viewport';

  let { children } = $props();

  // Before the first screen draws: fit the page to the window (small iPad windows, screen bars).
  fitViewport();
  applyAppearance(null);
  // The app only: a web page shouldn't make noise on a silenced phone.
  if (isTauri()) playAsMedia();

  // The opening plays once each time the app starts, not when a page reloads. Screens wait
  // for it, so nothing speaks or moves behind it.
  const INTRO_SEEN = 'intro-seen';
  let opening = $state(!sessionStorage.getItem(INTRO_SEEN));
  function opened() {
    sessionStorage.setItem(INTRO_SEEN, '1');
    opening = false;
  }

  // Spoken guidance ("Tap your picture") is about the screen it was said on.
  beforeNavigate(() => {
    if (narration.caption) stopSpeaking();
  });

  onMount(() => {
    void initSession();
    // Web edition: play without a connection after the first visit.
    if (WEB && import.meta.env.PROD && 'serviceWorker' in navigator)
      navigator.serviceWorker.register(`${base}/service-worker.js`, { scope: `${base}/` }).catch(() => {});
    // Dev builds only: lets the UI tour (scripts/ui) move between pages like a click would.
    if (import.meta.env.DEV) (window as unknown as { __goto: typeof goto }).__goto = goto;
    // The same for commands, whichever edition this is (the web edition has no Tauri).
    if (import.meta.env.DEV) void import('$backend').then((b) => ((window as unknown as { __invoke: unknown }).__invoke = b.invoke));
  });
</script>

{#if session.ready && !opening}
  {@render children()}
{/if}
{#if !opening && !session.ready}
  <main class="waiting" aria-live="polite">
    <Bit size={190} mood={session.failed ? 'oops' : 'think'} />
    {#if session.failed}
      <h1>Bit couldn't wake up</h1>
      <p>{WEB ? 'The app didn’t finish loading. Check the internet connection, then try again.' : 'The app couldn’t open its data. Try again, or restart the app.'}</p>
      <Button onclick={() => initSession()}>Try again</Button>
    {:else}
      <p>Bit is waking up…</p>
    {/if}
  </main>
{/if}
{#if opening}
  <Intro ondone={opened} />
{/if}

<Celebration />
<BreakReminder />
<Captions />

<style>
  .waiting {
    min-height: var(--screen-h);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 24px;
    text-align: center;
  }
  .waiting > * {
    margin: 0;
  }
  .waiting p {
    max-width: 46ch;
    color: var(--ink-soft);
  }
</style>
