<!-- Light or dark. Saved where the app looks for it, so the game opens the same way. -->
<script lang="ts">
  import { onMount } from 'svelte';

  let dark = $state(false);
  onMount(() => (dark = document.documentElement.dataset.theme === 'dark'));

  function flip() {
    dark = !dark;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try {
      localStorage.setItem('guest-theme', dark ? 'dark' : 'light');
    } catch {
      /* it still changes for this visit */
    }
  }
</script>

<button type="button" role="switch" aria-checked={dark} aria-label="Dark theme" onclick={flip}><span class="emoji" aria-hidden="true">{dark ? '🌙' : '🌞'}</span></button>

<style>
  button {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: 50%;
    background: var(--surface);
    font-size: 25px;
    cursor: pointer;
  }
</style>
