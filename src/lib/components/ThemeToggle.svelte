<!-- Sun/moon switch. Saves to the current profile, or to this computer before anyone signs in. -->
<script lang="ts">
  import Icon from './Icon.svelte';
  import { isDark, setGuestTheme } from '$lib/state/appearance';
  import { patchProfile, session } from '$lib/state/session.svelte';

  let dark = $state(false);

  $effect(() => {
    // Re-read whenever the profile (and so the theme) changes.
    void session.profile?.theme;
    dark = isDark();
    const obs = new MutationObserver(() => (dark = isDark()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  });

  async function toggle() {
    const next = dark ? 'light' : 'dark';
    if (session.profile) await patchProfile({ theme: next });
    else setGuestTheme(next);
  }
</script>

<button class="toggle" onclick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
  <span class={['knob', { dark }]}>
    <Icon name={dark ? 'moon' : 'sun'} size={20} />
  </span>
</button>

<style>
  .toggle {
    width: 74px;
    height: 42px;
    padding: 4px;
    border: none;
    border-radius: 999px;
    background: var(--surface-2);
    box-shadow: inset 0 0 0 var(--w-thin) var(--edge-quiet);
    cursor: pointer;
    flex: none;
  }
  .knob {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--sun);
    color: #6b4a00;
    box-shadow: var(--pop-sm);
    transition:
      transform var(--dur) var(--ease-spring),
      background var(--dur);
  }
  .knob.dark {
    transform: translateX(32px);
    background: var(--primary);
    color: var(--primary-ink);
  }
</style>
