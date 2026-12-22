<!-- Bit's workshop: dress up Bit with unlocked colours, hats and antennas, and pick a map theme. -->
<script lang="ts">
  import { LINES, lineFor, voice } from '$lib/voice';
  import { api, errorText } from '$lib/api';
  import type { CosmeticView, Slot, Wardrobe } from '$lib/api/types';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { toast } from '$lib/state/celebrate.svelte';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { patchProfile, session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';

  requireProfile();

  /** Colours every child can use from the start (same as when making a profile). */
  const STARTER = ['#5B5BD6', '#FF7A59', '#2BB673', '#3FB8E8', '#9B6BFF', '#FF6B8B', '#F59E0B', '#14B8A6'];

  let wardrobe = $state<Wardrobe | null>(null);
  let tab = $state<Slot>('hat');
  let busy = $state(false);
  const profileId = $derived(session.profile?.id);
  const profile = $derived(session.profile);
  const tier = $derived(profile?.tier ?? 1);

  $effect(() => {
    const pid = profileId;
    if (!pid) return;
    setAccent(null);
    api.getWardrobe(pid).then((w) => {
      wardrobe = w;
      if (session.profile?.tier === 1) voice(LINES.workshop);
    });
  });

  const tabs = $derived(
    [
      { slot: 'hat' as Slot, label: 'Hats', icon: '🎩' },
      { slot: 'antenna' as Slot, label: 'Antennas', icon: '📡' },
      { slot: 'color' as Slot, label: 'Colours', icon: '🎨' },
      tier === 1 ? { slot: 'map' as Slot, label: 'Map', icon: '🗺️' } : { slot: 'map' as Slot, label: 'Backdrop', icon: '🖼️' },
    ].filter((t) => t.slot === 'color' || wardrobe?.items.some((i) => i.slot === t.slot)),
  );
  const items = $derived(wardrobe?.items.filter((i) => i.slot === tab) ?? []);
  const unlockedCount = $derived(wardrobe?.items.filter((i) => i.unlocked).length ?? 0);

  function worn(item: CosmeticView): boolean {
    const a = profile?.avatar;
    if (!a) return false;
    if (item.slot === 'hat') return a.hat === item.id;
    if (item.slot === 'antenna') return a.antenna === item.id;
    if (item.slot === 'map') return a.map === item.id;
    return a.color.toLowerCase() === item.value?.toLowerCase();
  }
  const plainWorn = $derived(
    tab === 'hat' ? !profile?.avatar.hat : tab === 'antenna' ? !profile?.avatar.antenna : tab === 'map' ? !profile?.avatar.map : false,
  );

  async function wear(slot: Slot, itemId: string | null) {
    if (!profile || busy) return;
    busy = true;
    try {
      session.profile = await api.setAvatarPart(profile.id, slot, itemId);
      sfx.chime();
    } catch (e) {
      toast(errorText(e));
    } finally {
      busy = false;
    }
  }

  async function wearColor(color: string) {
    if (!profile || busy) return;
    busy = true;
    try {
      await patchProfile({ avatar: { color } });
      sfx.chime();
    } finally {
      busy = false;
    }
  }

  function tapLocked(item: CosmeticView) {
    sfx.soft();
    toast(`${item.name}: ${item.hint}`);
    voice(`${item.name}. ${item.hint}.`);
  }

  const plainName = $derived(tab === 'hat' ? 'No hat' : tab === 'antenna' ? 'Classic antenna' : tier === 1 ? 'Sunny sea' : 'Plain grid');
  const plainIcon = $derived(tab === 'hat' ? '🚫' : tab === 'antenna' ? '🔴' : tier === 1 ? '🌊' : '▦');
</script>

{#if profile && wardrobe}
  <div class="page">
    <AppHeader />
    <div class="workshop fade-up">
      <section class="stage card" aria-label="Your Bit">
        <h1>{tier === 1 ? "Bit's Workshop" : 'Customise Bit'}</h1>
        <div class={['podium', profile.avatar.map ?? 'map-sunny']}>
          <Bit size={tier === 1 ? 230 : 200} mood="cheer" color={profile.avatar.color} upgraded={tier === 2} />
        </div>
        <p class="muted small">{unlockedCount} of {wardrobe.items.length} things unlocked. Keep learning to find more!</p>
        <p class="honest small">Dressing up Bit is just for fun. It doesn't change how Bit works.</p>
      </section>

      <section class="closet">
        <div class="tabs" role="tablist" aria-label="Parts">
          {#each tabs as t (t.slot)}
            <button class={['tab', { on: tab === t.slot }]} role="tab" aria-selected={tab === t.slot} onclick={() => ((tab = t.slot), sfx.pop())}>
              <span class="emoji">{t.icon}</span> {t.label}
            </button>
          {/each}
        </div>

        <div role="tabpanel"><ul class="items">
          {#if tab === 'color'}
            {#each STARTER as c (c)}
              <li>
                <button class={['item', { worn: profile.avatar.color.toLowerCase() === c.toLowerCase() }]} onclick={() => wearColor(c)} aria-label="Colour {c}" aria-pressed={profile.avatar.color.toLowerCase() === c.toLowerCase()}>
                  <span class="swatch" style="--c: {c}"></span>
                </button>
              </li>
            {/each}
          {:else}
            <li>
              <button class={['item', { worn: plainWorn }]} onclick={() => wear(tab, null)} aria-pressed={plainWorn}>
                <span class="i-icon emoji">{plainIcon}</span>
                <span class="i-name">{plainName}</span>
              </button>
            </li>
          {/if}
          {#each items as item (item.id)}
            <li>
              {#if item.unlocked}
                <button class={['item', { worn: worn(item) }]} onclick={() => (item.slot === 'color' && item.value ? wearColor(item.value) : wear(item.slot, item.id))} aria-pressed={worn(item)}>
                  {#if item.slot === 'color'}
                    <span class="swatch" style="--c: {item.value}"></span>
                  {:else}
                    <span class="i-icon emoji">{item.icon}</span>
                  {/if}
                  <span class="i-name">{item.name}</span>
                </button>
              {:else}
                <button class="item locked" onclick={() => tapLocked(item)}>
                  <span class="visually-hidden">Locked:</span>
                  <span class="i-icon emoji" aria-hidden="true">{item.icon}</span>
                  <span class="i-name">{item.name}</span>
                  <span class="i-hint"><Icon name="lock" size={14} /> {item.hint}</span>
                </button>
              {/if}
            </li>
          {/each}
        </ul></div>
      </section>
    </div>
  </div>
{/if}

<style>
  .workshop {
    display: grid;
    grid-template-columns: minmax(320px, 0.8fr) 1.2fr;
    gap: 24px;
    align-items: start;
  }
  .stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 10px;
    padding: 24px;
  }
  .stage h1 {
    margin: 0;
    font-size: var(--fs-h2);
  }
  .podium {
    --sea: var(--sky);
    display: grid;
    place-items: center;
    width: 100%;
    padding: 28px 0 18px;
    border-radius: var(--radius-lg);
    background: repeating-conic-gradient(
      from 4deg at 50% 62%,
      color-mix(in srgb, var(--sea) 46%, var(--surface)) 0 10deg,
      color-mix(in srgb, var(--sea) 28%, var(--surface)) 10deg 20deg
    );
  }
  .podium.map-sunset {
    --sea: var(--coral);
  }
  .podium.map-candy {
    --sea: #f06bc8;
  }
  .podium.backdrop-blueprint {
    background:
      linear-gradient(color-mix(in srgb, #3fb8e8 22%, transparent) 1px, transparent 1px) 0 0 / 22px 22px,
      linear-gradient(90deg, color-mix(in srgb, #3fb8e8 22%, transparent) 1px, transparent 1px) 0 0 / 22px 22px,
      color-mix(in srgb, #1d4f91 20%, var(--surface));
  }
  .podium.backdrop-circuit {
    background:
      repeating-linear-gradient(90deg, transparent 0 38px, color-mix(in srgb, #2bb673 35%, transparent) 38px 40px),
      repeating-linear-gradient(0deg, transparent 0 46px, color-mix(in srgb, #2bb673 25%, transparent) 46px 48px),
      color-mix(in srgb, #0f3d2e 18%, var(--surface));
  }
  .podium.backdrop-night {
    background: repeating-conic-gradient(from 4deg at 50% 62%, #232a63 0 10deg, #1a2050 10deg 20deg);
  }
  .podium.map-night {
    background: repeating-conic-gradient(from 4deg at 50% 62%, #2d3480 0 10deg, #222866 10deg 20deg);
  }
  .honest {
    color: var(--ink-faint);
    margin: 0;
  }
  .small {
    font-size: var(--fs-tiny);
  }
  .tabs {
    display: flex;
    gap: 8px;
    margin-bottom: 14px;
  }
  .tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 56px;
    padding: 0 20px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .tab.on {
    border-color: var(--primary);
    background: var(--primary-soft);
    color: var(--primary-deep);
  }
  :global([data-theme='dark']) .tab.on {
    color: var(--ink);
  }
  .items {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 12px;
  }
  .item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 100%;
    min-height: 128px;
    padding: 12px 10px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
  }
  .item:hover {
    transform: translateY(-3px);
  }
  .item.worn {
    border-color: var(--primary);
    box-shadow: 0 0 0 4px var(--primary-soft), var(--shadow-sm);
  }
  .item.worn::after {
    content: '✓';
    position: absolute;
    top: 8px;
    right: 10px;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--primary);
    color: white;
    font-weight: 800;
    font-size: 15px;
  }
  .item.locked {
    background: color-mix(in srgb, var(--surface) 55%, transparent);
    border: 2px dashed var(--ink-faint);
    box-shadow: none;
  }
  .item.locked .i-icon {
    filter: grayscale(1) opacity(0.4);
  }
  .i-icon {
    font-size: 44px;
    line-height: 1;
  }
  .i-name {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    text-align: center;
  }
  .i-hint {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    text-align: center;
  }
  .swatch {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: inset 0 -6px 0 rgb(0 0 0 / 0.15);
  }
  :global([data-tier='2']) .item {
    min-height: 104px;
    border-radius: var(--radius);
  }
  :global([data-tier='2']) .tab {
    min-height: 44px;
  }

  /* iPad held upright: Bit above the wardrobe, and the tabs may wrap. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .workshop {
      grid-template-columns: 1fr;
    }
    .tabs {
      flex-wrap: wrap;
    }
  }
</style>
