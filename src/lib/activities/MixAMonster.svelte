<!--
  Mix-a-Monster (World 8). The child picks a head, a body, legs and a colour from
  "parts Bit learned from lots of pictures" (each part says which pictures), picks a
  fun name (no typing), and makes a brand-new creature. Bit explains it mixed patterns
  it learned, which is how AI art tools make new things. Make as many as you like.

  props: { seed?: number }   // parts, colours and names are built in (parts/monster.ts)
  metrics: { made }          // monsters made in this go
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { sfx } from '$lib/sound';
  import MonsterSvg from './parts/MonsterSvg.svelte';
  import { BODIES, COLORS, HEADS, LEGS, NAMES, colorCss, type Part } from './parts/monster';
  import { seeded, shuffled, type ActivityProps } from './types';

  type Slot = 'head' | 'body' | 'legs' | 'color' | 'name';
  type Monster = Record<Slot, string | null>;

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  const TABS: { id: Slot; label: string; emoji: string }[] = [
    { id: 'head', label: 'Head', emoji: '🙂' },
    { id: 'body', label: 'Body', emoji: '🧸' },
    { id: 'legs', label: 'Legs', emoji: '🦵' },
    { id: 'color', label: 'Colour', emoji: '🎨' },
    { id: 'name', label: 'Name', emoji: '🏷️' },
  ];
  const PARTS: Record<'head' | 'body' | 'legs', Part[]> = { head: HEADS, body: BODIES, legs: LEGS };

  // svelte-ignore state_referenced_locally
  const names = shuffled(NAMES, seeded(Number(props.seed ?? 3) * 29 + 5));
  const empty = (): Monster => ({ head: null, body: null, legs: null, color: null, name: null });

  let pick = $state<Monster>(empty());
  let tab = $state<Slot>('head');
  let made = $state<Monster[]>([]);
  let showing = $state(false); // the finished monster is on show
  let message = $state({ mood: 'talk', text: 'Pick parts I learned from lots of pictures!' });

  const ready = $derived(TABS.every((t) => pick[t.id]));

  function choose(slot: Slot, id: string) {
    if (showing) return;
    pick[slot] = id;
    sfx.pop();
    if (slot === 'color') message = { mood: 'talk', text: `${COLORS.find((c) => c.id === id)?.label} it is!` };
    else if (slot === 'name') message = { mood: 'cheer', text: `${id}? What a fun name! Now tap “Make my monster”.` };
    else {
      const part = PARTS[slot].find((p) => p.id === id)!;
      message = { mood: 'talk', text: `${part.label}! I learned that pattern from ${part.from}.` };
    }
    const next = TABS.find((t) => !pick[t.id]);
    if (next) tab = next.id;
  }

  function make() {
    if (!ready || showing) return;
    made = [...made, { ...pick }];
    showing = true;
    sfx.fanfare();
    message = { mood: 'cheer', text: `Meet ${pick.name}! I mixed patterns from lots of pictures to make something new.` };
    oncomplete({ made: made.length });
  }

  function again() {
    pick = empty();
    tab = 'head';
    showing = false;
    sfx.pop();
    message = { mood: 'talk', text: 'Let’s mix a new one! Pick a head.' };
  }
</script>

<div class="mm tier-{tier}">
  <section class="preview card">
    <div class={['stage', { show: showing }]}>
      <MonsterSvg head={pick.head} body={pick.body} legs={pick.legs} color={pick.color} size={tier === 1 ? 220 : 200} label={pick.name ? `${pick.name}, your monster` : 'Your monster so far'} />
    </div>
    <p class="m-name">{pick.name ?? '???'}</p>
    {#if made.length}
      <div class="gallery" aria-label="Monsters you made">
        {#each made.slice(-5) as m, i (i)}
          <span class="mini" title={m.name ?? ''}><MonsterSvg head={m.head} body={m.body} legs={m.legs} color={m.color} size={44} label={m.name ?? 'A monster'} /></span>
        {/each}
      </div>
    {/if}
  </section>

  <section class="maker">
    <div class="tabs">
      {#each TABS as t (t.id)}
        <button class={['tab', { on: tab === t.id, set: pick[t.id] }]} data-tab={t.id} aria-pressed={tab === t.id} onclick={() => (tab = t.id)} disabled={showing}>
          <span class="emoji">{pick[t.id] ? '✓' : t.emoji}</span>
          {t.label}
        </button>
      {/each}
    </div>

    <div class="options">
      {#if tab === 'color'}
        <div class="grid colors">
          {#each COLORS as c (c.id)}
            <button class={['part-option swatch', { on: pick.color === c.id }]} data-part="color" aria-pressed={pick.color === c.id} onclick={() => choose('color', c.id)} disabled={showing}>
              <span class="dot" style="background: {colorCss(c.id)}"></span>
              {c.label}
            </button>
          {/each}
        </div>
      {:else if tab === 'name'}
        <div class="grid names">
          {#each names as n (n)}
            <button class={['part-option name-option', { on: pick.name === n }]} data-part="name" aria-pressed={pick.name === n} onclick={() => choose('name', n)} disabled={showing}>
              {n}
            </button>
          {/each}
        </div>
      {:else}
        <p class="learned">Parts I learned from lots of pictures:</p>
        <div class="grid parts">
          {#each PARTS[tab] as p (p.id)}
            <button class={['part-option', { on: pick[tab] === p.id }]} data-part={tab} aria-pressed={pick[tab] === p.id} onclick={() => choose(tab, p.id)} disabled={showing}>
              <span class="emoji p-emoji">{p.emoji}</span>
              <span class="p-text">
                <span class="p-label">{p.label}</span>
                <span class="p-from">from {p.from}</span>
              </span>
            </button>
          {/each}
        </div>
      {/if}
    </div>

    <div class="say">
      <Bit size={tier === 1 ? 64 : 52} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p class="say-text" aria-live="polite">{message.text}</p>
      {#if showing}
        <Button variant="secondary" class="again" onclick={again}>Make another</Button>
      {:else}
        <Button variant="sun" class="make-btn" onclick={make} disabled={!ready}>✨ Make my monster</Button>
      {/if}
    </div>
  </section>
</div>

<style>
  .mm {
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    gap: 22px;
    align-items: stretch;
  }
  .preview {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 16px;
    background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  }
  .stage {
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 55%, color-mix(in srgb, var(--accent) 32%, var(--surface-2)) 0, transparent 70%);
  }
  .stage.show {
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .m-name {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--fs-h3);
    font-weight: var(--display-weight);
  }
  .gallery {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .mini {
    display: inline-block;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .maker {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .tabs {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
  }
  .tab {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 64px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    cursor: pointer;
  }
  .tab.set {
    border-color: color-mix(in srgb, var(--mint) 60%, var(--line));
  }
  .tab.on {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, var(--surface));
  }
  .tab:disabled {
    cursor: default;
    opacity: 0.6;
  }
  .options {
    min-height: 230px;
  }
  .learned {
    margin: 0 0 8px;
    color: var(--ink-soft);
    font-size: var(--fs-small);
    font-family: var(--font-heading);
  }
  .grid {
    display: grid;
    gap: 12px;
  }
  .parts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .colors,
  .names {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .part-option {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 88px;
    padding: 10px 16px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    text-align: left;
    font-family: var(--font-heading);
    font-weight: 600;
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
  }
  .part-option:hover:not(:disabled) {
    transform: translateY(-3px);
    border-color: var(--accent);
  }
  .part-option.on {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 12%, var(--surface));
  }
  .part-option:disabled {
    cursor: default;
  }
  .name-option {
    justify-content: center;
    font-size: var(--fs-body);
  }
  .p-emoji {
    font-size: 40px;
  }
  .p-text {
    display: flex;
    flex-direction: column;
  }
  .p-from {
    color: var(--ink-soft);
    font-family: var(--font-body);
    font-weight: 400;
    font-size: var(--fs-tiny);
  }
  .dot {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 3px rgb(0 0 0 / 0.12);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 10px 6px 6px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--pop-sm);
  }
  .say-text {
    flex: 1;
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* iPad held upright: the monster above the parts. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .mm {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .tabs {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
