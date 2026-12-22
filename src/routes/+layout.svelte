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
  import { goto } from '$app/navigation';
  import BreakReminder from '$lib/components/BreakReminder.svelte';
  import Captions from '$lib/components/Captions.svelte';
  import Celebration from '$lib/components/Celebration.svelte';
  import Intro from '$lib/components/Intro.svelte';
  import { applyAppearance } from '$lib/state/appearance';
  import { initSession, session } from '$lib/state/session.svelte';
  import { fitViewport } from '$lib/state/viewport';

  let { children } = $props();

  // Before the first screen draws: fit the page to the window (small iPad windows, screen bars).
  fitViewport();
  applyAppearance(null);

  // The opening plays once each time the app starts, not when a page reloads. Screens wait
  // for it, so nothing speaks or moves behind it.
  const INTRO_SEEN = 'intro-seen';
  let opening = $state(!sessionStorage.getItem(INTRO_SEEN));
  function opened() {
    sessionStorage.setItem(INTRO_SEEN, '1');
    opening = false;
  }

  onMount(() => {
    void initSession();
    // Dev builds only: lets the UI tour (scripts/ui) move between pages like a click would.
    if (import.meta.env.DEV) (window as unknown as { __goto: typeof goto }).__goto = goto;
  });
</script>

{#if session.ready && !opening}
  {@render children()}
{/if}
{#if opening}
  <Intro ondone={opened} />
{/if}

<Celebration />
<BreakReminder />
<Captions />
