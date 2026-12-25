<!-- "Me": the child's own settings. Every change saves at once. -->
<script lang="ts">
  import { DEVICE } from '$lib/edition';
  import { errorText } from '$lib/api';
  import type { BitVoice, MotionPref, ProfileSettings, TextSize, ThemePref } from '$lib/api/types';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { patchProfile, session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';
  import { LINES, voice } from '$lib/voice';

  requireProfile();
  $effect(() => setAccent(null));

  const colors = ['#5B5BD6', '#FF7A59', '#2BB673', '#3FB8E8', '#9B6BFF', '#FF6B8B', '#F59E0B', '#14B8A6'];
  const p = $derived(session.profile);
  let nickname = $state(session.profile?.nickname ?? '');
  let message = $state('');

  async function set(settings: Partial<ProfileSettings>) {
    if (!p) return;
    sfx.pop();
    await patchProfile({ settings: { ...p.settings, ...settings } });
  }

  async function setTheme(theme: ThemePref) {
    sfx.pop();
    await patchProfile({ theme });
  }

  async function saveName() {
    try {
      await patchProfile({ nickname });
      message = 'Saved!';
    } catch (e) {
      message = errorText(e);
    }
  }

  const themes: [ThemePref, string][] = [['system', `Same as ${DEVICE}`], ['light', 'Light'], ['dark', 'Dark']];
  const sizes: [TextSize, string][] = [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Extra large']];
  const motions: [MotionPref, string][] = [['system', `Same as ${DEVICE}`], ['reduced', 'Less motion'], ['full', 'All the fun']];
  const voices: [BitVoice, string][] = [['british', 'British'], ['american', 'American']];

  /** Switches Bit's voice, then lets the child hear it. */
  async function chooseVoice(v: BitVoice) {
    await set({ voice: v });
    voice(LINES.voiceSample);
  }
</script>

{#if p}
  <div class="page">
    <AppHeader />
    <h1 class="fade-up">{p.tier === 1 ? 'Me and my Bit' : 'Settings'}</h1>

    <div class="layout">
      <section class="card who">
        <Bit size={170} mood="wave" color={p.avatar.color} upgraded={p.tier === 2} />
        <label class="field">
          <span class="eyebrow">Nickname</span>
          <span class="row">
            <input bind:value={nickname} maxlength="20" autocomplete="off" />
            <Button size="sm" onclick={saveName} disabled={nickname.trim() === p.nickname}>Save</Button>
          </span>
          {#if message}<span class="msg">{message}</span>{/if}
        </label>
        <span class="eyebrow">Bit's colour</span>
        <div class="colors">
          {#each colors as c}
            <button class={['swatch', { sel: p.avatar.color.toLowerCase() === c.toLowerCase() }]} style="--c: {c}" aria-label="Colour {c}" aria-pressed={p.avatar.color.toLowerCase() === c.toLowerCase()} onclick={() => { sfx.pop(); void patchProfile({ avatar: { color: c } }); }}></button>
          {/each}
        </div>
        <Button variant="secondary" size="sm" href="/bit">🎩 Hats and more</Button>
      </section>

      <section class="card prefs">
        <div class="pref">
          <span class="label">Look</span>
          <div class="seg" role="radiogroup" aria-label="Theme">
            {#each themes as [v, l]}<button role="radio" aria-checked={p.theme === v} class={{ on: p.theme === v }} onclick={() => setTheme(v)}>{l}</button>{/each}
          </div>
        </div>
        <div class="pref">
          <span class="label">Read aloud to me</span>
          <button class={['switch', { on: p.settings.narration }]} role="switch" aria-checked={p.settings.narration} aria-label="Read aloud" onclick={() => set({ narration: !p.settings.narration })}><span></span></button>
        </div>
        <div class="pref">
          <span class="label">Bit's voice</span>
          <div class="seg" role="radiogroup" aria-label="Bit's voice">
            {#each voices as [v, l]}<button role="radio" aria-checked={p.settings.voice === v} class={{ on: p.settings.voice === v }} onclick={() => chooseVoice(v)}>{l}</button>{/each}
          </div>
        </div>
        <div class="pref">
          <span class="label">Sounds</span>
          <button class={['switch', { on: p.settings.sound }]} role="switch" aria-checked={p.settings.sound} aria-label="Sounds" onclick={() => set({ sound: !p.settings.sound })}><span></span></button>
        </div>
        <div class="pref">
          <span class="label">Text size</span>
          <div class="seg" role="radiogroup" aria-label="Text size">
            {#each sizes as [v, l], i}<button role="radio" aria-checked={p.settings.textSize === v} class={{ on: p.settings.textSize === v }} onclick={() => set({ textSize: v })} aria-label={l}><span style="font-size: {16 + i * 3}px">Aa</span></button>{/each}
          </div>
        </div>
        <div class="pref">
          <span class="label">Easy-read letters <small>Extra-clear letter shapes</small></span>
          <button class={['switch', { on: p.settings.easyRead }]} role="switch" aria-checked={p.settings.easyRead} aria-label="Easy-read letters" onclick={() => set({ easyRead: !p.settings.easyRead })}><span></span></button>
        </div>
        <div class="pref">
          <span class="label">Movement</span>
          <div class="seg" role="radiogroup" aria-label="Motion">
            {#each motions as [v, l]}<button role="radio" aria-checked={p.settings.motion === v} class={{ on: p.settings.motion === v }} onclick={() => set({ motion: v })}>{l}</button>{/each}
          </div>
        </div>
      </section>
    </div>
  </div>
{/if}

<style>
  .layout {
    display: grid;
    grid-template-columns: 340px 1fr;
    gap: 22px;
    align-items: start;
  }
  .card {
    padding: 26px 28px;
  }
  .who {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .field {
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .row {
    display: flex;
    gap: 8px;
  }
  input {
    flex: 1;
    min-width: 0;
    padding: 10px 14px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface-2);
    font-family: var(--font-heading);
    font-size: var(--fs-body);
  }
  .msg {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .colors {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    width: 100%;
  }
  .swatch {
    aspect-ratio: 1;
    border-radius: 50%;
    border: 4px solid var(--surface);
    background: var(--c);
    box-shadow: var(--shadow-sm);
    cursor: pointer;
  }
  .swatch.sel {
    box-shadow: 0 0 0 4px var(--primary);
  }
  .prefs {
    display: flex;
    flex-direction: column;
  }
  .pref {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 16px 0;
    border-bottom: 2px solid var(--edge-soft);
  }
  .pref:last-child {
    border-bottom: none;
  }
  .label {
    font-family: var(--font-heading);
    font-weight: 600;
    display: flex;
    flex-direction: column;
  }
  .label small {
    font-family: var(--font-body);
    font-weight: 400;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .seg {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: 999px;
    background: var(--surface-2);
  }
  .seg button {
    min-height: 44px;
    padding: 0 16px;
    border: none;
    border-radius: 999px;
    background: transparent;
    cursor: pointer;
    font-weight: 700;
    font-size: var(--fs-small);
  }
  .seg button.on {
    background: var(--primary);
    color: var(--primary-ink);
  }
  .switch {
    width: 72px;
    height: 40px;
    padding: 4px;
    border: none;
    border-radius: 999px;
    background: var(--line);
    cursor: pointer;
    flex: none;
    transition: background var(--dur);
  }
  .switch span {
    display: block;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: white;
    box-shadow: var(--pop-sm);
    transition: transform var(--dur) var(--ease-spring);
  }
  .switch.on {
    background: var(--mint);
  }
  .switch.on span {
    transform: translateX(32px);
  }
  :global([data-tier='2']) .seg,
  :global([data-tier='2']) .seg button {
    border-radius: var(--radius-sm);
  }

  /* iPad held upright: Bit's card above the settings, not beside them. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .layout {
      grid-template-columns: 1fr;
    }
    .colors {
      max-width: 420px;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
    }
    .card {
      padding: 18px 16px;
    }
    .pref {
      gap: 8px 14px;
      padding: 12px 0;
    }
    /* A choice of several goes under its name; a switch stays beside it. */
    .pref:has(.seg) {
      flex-direction: column;
      align-items: stretch;
    }
    .seg button {
      flex: 1;
      padding: 0 6px;
    }
  }
</style>
