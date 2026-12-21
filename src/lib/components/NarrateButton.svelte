<!-- "Read to me": reads a block of text aloud and shows when it is speaking. -->
<script lang="ts">
  import Icon from './Icon.svelte';
  import { narration, toggleSpeak } from '$lib/narration.svelte';
  import { session } from '$lib/state/session.svelte';

  let { text, id, label = true }: { text: string; id: string; label?: boolean } = $props();
  const active = $derived(narration.speakingId === id);
</script>

{#if narration.available}
  <button
    class={['narrate', { active, 'icon-only': !label }]}
    onclick={() => toggleSpeak(text, id, session.profile?.tier ?? 1)}
    aria-pressed={active}
    aria-label={active ? 'Stop reading' : 'Read to me'}
  >
    <Icon name="speaker" size={22} />
    {#if label}<span>{active ? 'Stop' : 'Read to me'}</span>{/if}
  </button>
{/if}

<style>
  .narrate {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 16px;
    border: none;
    border-radius: 999px;
    background: var(--primary-soft);
    color: color-mix(in srgb, var(--primary) 80%, var(--text-mix));
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    cursor: pointer;
    transition: background var(--dur-fast), transform var(--dur-fast);
    flex: none;
  }
  :global([data-theme='dark']) .narrate {
    color: var(--ink);
  }
  .narrate:hover {
    transform: translateY(-1px);
  }
  .icon-only {
    width: 44px;
    padding: 0;
    justify-content: center;
  }
  .active {
    background: var(--primary);
    color: var(--primary-ink) !important;
    animation: pulse 1.2s ease-in-out infinite;
  }
  @keyframes pulse {
    0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--primary) 45%, transparent); }
    50% { box-shadow: 0 0 0 8px transparent; }
  }
</style>
