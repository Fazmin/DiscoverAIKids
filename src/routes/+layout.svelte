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
  import '$lib/design/tokens.css';
  import '$lib/design/base.css';

  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import BreakReminder from '$lib/components/BreakReminder.svelte';
  import Captions from '$lib/components/Captions.svelte';
  import Celebration from '$lib/components/Celebration.svelte';
  import { initSession, session } from '$lib/state/session.svelte';
  import { fitViewport } from '$lib/state/viewport';

  let { children } = $props();

  // Before the first screen draws: an upright iPad gets the 1024 px layout, scaled to fit.
  fitViewport();

  onMount(() => {
    void initSession();
    // Dev builds only: lets the UI tour (scripts/ui) move between pages like a click would.
    if (import.meta.env.DEV) (window as unknown as { __goto: typeof goto }).__goto = goto;
  });
</script>

{#if session.ready}
  {@render children()}
{/if}

<Celebration />
<BreakReminder />
<Captions />
