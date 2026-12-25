<!--
  Sort cards into baskets. Tap a card then a basket, or drag it. Every placement
  gets instant, kind feedback with the reason why.

  props: { bins: [{ text, emoji }], items: [{ text, emoji, bin, why }] }
  metrics: { sorted, mistakes }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { sfx } from '$lib/sound';
  import { seeded, shuffled, type ActivityProps } from './types';

  type Item = { text: string; emoji?: string | null; bin: number; why?: string };
  type Bin = { text: string; emoji?: string | null };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const bins: Bin[] = props.bins ?? [];
  // svelte-ignore state_referenced_locally
  const items: Item[] = shuffled(props.items ?? [], seeded((props.items?.length ?? 1) * 7919));

  let placed = $state<boolean[]>(items.map(() => false));
  let selected = $state<number | null>(null);
  let shaking = $state<number | null>(null);
  let mistakes = 0;
  // svelte-ignore state_referenced_locally
  let message = $state({
    mood: 'talk',
    text: tier === 1 ? 'Tap a card, then tap a basket. Or drag it!' : 'Select a card, then choose where it belongs. You can also drag.',
  });

  let drag = $state<{ i: number; x0: number; y0: number; dx: number; dy: number; active: boolean } | null>(null);
  let suppressClick = false;
  let hoverBin = $state<number | null>(null);

  const remaining = $derived(placed.filter((p) => !p).length);

  function place(i: number, b: number) {
    if (placed[i]) return;
    if (items[i].bin === b) {
      placed[i] = true;
      selected = null;
      sfx.chime();
      if (placed.every(Boolean)) {
        message = { mood: 'cheer', text: tier === 1 ? 'All sorted! You did it!' : 'All sorted. Nicely reasoned.' };
        oncomplete({ sorted: items.length, mistakes });
      } else {
        message = { mood: 'cheer', text: items[i].why ?? 'Yes!' };
      }
    } else {
      mistakes += 1;
      selected = null;
      shaking = i;
      setTimeout(() => (shaking = null), 480);
      sfx.soft();
      message = { mood: 'think', text: tier === 1 ? 'Hmm, not that basket. Think again!' : 'Not quite. Think about how it works, then try again.' };
    }
  }

  function binAt(x: number, y: number): number | null {
    const el = document.elementsFromPoint(x, y).find((e) => e instanceof HTMLElement && e.dataset.bin !== undefined) as HTMLElement | undefined;
    return el ? Number(el.dataset.bin) : null;
  }

  function down(e: PointerEvent, i: number) {
    if (placed[i] || e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag = { i, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, active: false };
  }

  function move(e: PointerEvent) {
    if (!drag) return;
    drag.dx = e.clientX - drag.x0;
    drag.dy = e.clientY - drag.y0;
    if (!drag.active && Math.hypot(drag.dx, drag.dy) > 8) {
      drag.active = true;
      selected = drag.i;
    }
    if (drag.active) hoverBin = binAt(e.clientX, e.clientY);
  }

  function up(e: PointerEvent) {
    if (!drag) return;
    const d = drag;
    drag = null;
    hoverBin = null;
    if (d.active) {
      suppressClick = true;
      const b = binAt(e.clientX, e.clientY);
      if (b !== null) place(d.i, b);
      else selected = null;
    }
  }

  function clickItem(i: number) {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (placed[i]) return;
    selected = selected === i ? null : i;
    sfx.pop();
  }

  function clickBin(b: number) {
    if (selected !== null) place(selected, b);
  }
</script>

<div class="sort tier-{tier}">
  <div class="tray" aria-label="Cards to sort">
    {#each items as it, i}
      {#if !placed[i]}
        <button
          class={['card-item', { sel: selected === i, shake: shaking === i, dragging: drag?.i === i && drag.active }]}
          style={drag?.i === i && drag.active ? `transform: translate(${drag.dx}px, ${drag.dy}px) rotate(3deg)` : ''}
          aria-pressed={selected === i}
          onpointerdown={(e) => down(e, i)}
          onpointermove={move}
          onpointerup={up}
          onpointercancel={() => (drag = null)}
          onclick={() => clickItem(i)}
        >
          {#if it.emoji}<span class="i-emoji emoji">{it.emoji}</span>{/if}
          <span class="i-text">{it.text}</span>
        </button>
      {/if}
    {/each}
    {#if remaining === 0}
      <p class="empty">Every card is in a basket.</p>
    {/if}
  </div>

  <div class="bins" style="--n: {bins.length}" data-bins={bins.length}>
    {#each bins as b, bi}
      <button class={['bin', { armed: selected !== null, hover: hoverBin === bi }]} data-bin={bi} onclick={() => clickBin(bi)} aria-label="Put in {b.text}">
        <span class="bin-head" data-bin={bi}>
          {#if b.emoji}<span class="emoji bin-emoji" data-bin={bi}>{b.emoji}</span>{/if}
          <span data-bin={bi}>{b.text}</span>
        </span>
        <span class="bin-items" data-bin={bi}>
          {#each items as it, i}
            {#if placed[i] && it.bin === bi}
              <span class="placed" data-bin={bi}>{#if it.emoji}<span class="emoji">{it.emoji}</span>{/if} {it.text}</span>
            {/if}
          {/each}
        </span>
      </button>
    {/each}
  </div>

  <div class="say" aria-live="polite">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    {#key message.text}<p class="say-text">{message.text}</p>{/key}
  </div>
</div>

<style>
  .sort {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 100%;
  }
  .tray {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 14px;
    min-height: 120px;
  }
  .card-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 160px;
    min-height: 118px;
    padding: 12px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: grab;
    touch-action: none;
    user-select: none;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast),
      box-shadow var(--dur-fast);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .card-item:hover {
    transform: translateY(-3px);
  }
  .card-item.sel {
    border-color: var(--primary);
    box-shadow: 0 0 0 5px var(--primary-soft), var(--shadow);
    transform: translateY(-6px) scale(1.04);
  }
  .card-item.dragging {
    transition: none;
    z-index: 10;
    cursor: grabbing;
    box-shadow: var(--pop-lg);
  }
  .card-item.shake {
    animation: wiggle 0.45s ease;
    border-color: var(--rose);
  }
  .i-emoji {
    font-size: 44px;
  }
  .i-text {
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--fs-small);
    line-height: 1.2;
    text-align: center;
  }
  .tier-2 .card-item {
    width: 210px;
    min-height: 96px;
    border-width: 2px;
  }
  .tier-2 .i-emoji {
    font-size: 30px;
  }
  .tier-2 .i-text {
    font-family: var(--font-body);
    font-weight: 400;
  }
  .empty {
    color: var(--ink-faint);
    align-self: center;
  }
  .bins {
    display: grid;
    grid-template-columns: repeat(var(--n), 1fr);
    gap: 16px;
  }
  .bin {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 170px;
    padding: 14px;
    border: 3px dashed color-mix(in srgb, var(--accent) 40%, var(--line));
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--accent) 6%, var(--surface-2));
    color: var(--ink);
    cursor: pointer;
    text-align: left;
    transition:
      border-color var(--dur-fast),
      background var(--dur-fast),
      transform var(--dur-fast);
  }
  .bin.armed {
    border-color: var(--accent);
  }
  .bin.hover,
  .bin.armed:hover {
    background: color-mix(in srgb, var(--accent) 14%, var(--surface-2));
    transform: scale(1.015);
  }
  .bin-head {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 8px;
    border-radius: var(--radius);
    background: var(--surface);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
  }
  .bin-emoji {
    font-size: 34px;
  }
  .bin-items {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .placed {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    background: var(--surface);
    font-size: var(--fs-tiny);
    font-weight: 700;
    box-shadow: var(--pop-sm);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 18px 8px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--pop-sm);
    align-self: center;
    max-width: 720px;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* iPad held upright: four baskets in two rows of two, so the cards in them stay readable. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .bins[data-bins='4'] {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .bins {
      grid-template-columns: repeat(min(var(--n), 2), minmax(0, 1fr));
      gap: 10px;
    }
    .bin {
      min-width: 0;
      min-height: 110px;
      padding: 10px;
    }
    .bin-head {
      overflow-wrap: anywhere;
    }
  }
</style>
