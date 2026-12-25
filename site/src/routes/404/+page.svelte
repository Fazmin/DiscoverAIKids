<!-- GitHub Pages shows this for any address it doesn't know (scripts/web.mjs sends the app's own addresses back to the app). -->
<script lang="ts">
  import { base } from '$app/paths';
  import Bit from '$lib/components/Bit.svelte';
</script>

<svelte:head>
  <title>Page not found | Discover AI Kids</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main>
  <Bit size={200} mood="oops" hat={null} antenna={null} lipSync={false} label="" />
  <h1>There’s no page here</h1>
  <p>The address might have a typo, or the page has moved.</p>
  <p class="ways"><a href="{base}/play/" data-sveltekit-reload>Play the game</a> <a href="{base}/" data-sveltekit-reload>Go to the front page</a></p>
</main>

<style>
  main {
    display: grid;
    align-content: center;
    justify-items: center;
    min-height: 100dvh;
    padding: 24px;
    text-align: center;
  }
  p {
    margin: 0 0 18px;
    color: var(--ink-soft);
  }
  .ways {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px 28px;
    font-family: var(--font-heading);
    font-weight: 600;
  }
</style>
