<!--
  AI Helper Town: a map with places to visit (hospital, farm, lab…). Tapping one
  opens a short card on how AI helps there, always with who checks its work.
  Done after visiting `completeAt` places; visiting more is welcome and counted.

  props: { places: [{ name, emoji, helps, check, x, y }], completeAt?: number }
         // x, y: the place's centre on the map, in % of its width and height
  metrics: { visited }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Place = { name: string; emoji: string; helps: string; check: string; x: number; y: number };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const places: Place[] = props.places ?? [];
  // svelte-ignore state_referenced_locally
  const completeAt: number = Math.min(props.completeAt ?? 4, places.length);

  let current = $state<number | null>(null);
  let visited = $state<boolean[]>(places.map(() => false));
  let reported = 0;
  let message = $state({ mood: 'wave', text: 'Tap a place on the map. Let’s find the AI helpers!' });

  const count = $derived(visited.filter(Boolean).length);
  const place = $derived(current === null ? null : places[current]);

  function visit(i: number) {
    const again = visited[i];
    current = i;
    visited[i] = true;
    const n = visited.filter(Boolean).length;
    if (again) {
      sfx.pop();
      message = { mood: 'talk', text: `Back at the ${places[i].name.toLowerCase()}. People check the AI here too.` };
      return;
    }
    if (n === places.length) {
      sfx.fanfare();
      message = { mood: 'cheer', text: 'You visited the whole town! AI helps in lots of places, and people check its work.' };
    } else if (n === completeAt) {
      sfx.fanfare();
      message = { mood: 'cheer', text: `You found ${n} AI helpers! You can keep exploring if you like.` };
    } else {
      sfx.chime();
      const left = completeAt - n;
      message =
        left > 0
          ? { mood: 'talk', text: `That’s ${n}! Visit ${left} more place${left === 1 ? '' : 's'}.` }
          : { mood: 'cheer', text: `That’s ${n} places! AI is a helper, and people stay in charge.` };
    }
    if (n >= completeAt && n > reported) {
      reported = n;
      oncomplete({ visited: n });
    }
  }
</script>

<div class="town tier-{tier}">
  <div class="map" role="group" aria-label="Helper Town map">
    <svg class="land" viewBox="0 0 600 400" preserveAspectRatio="none" aria-hidden="true">
      <rect class="sky" width="600" height="400" />
      <circle class="sun" cx="40" cy="38" r="20" />
      <path class="grass" d="M0 120 C120 90 220 130 320 110 S520 80 600 110 V400 H0 Z" />
      <path class="water" d="M0 368 C120 336 240 396 380 362 S540 340 600 366 V400 H0 Z" />
      {#each [0, 1, 2, 3] as r}<rect class="field" x="28" y={318 + r * 11} width="140" height="6" rx="3" />{/each}
      <path class="road" d="M102 120 C102 66 498 66 498 120 L498 280 C498 336 102 336 102 280 Z M300 78 V224" />
      <path class="lane" d="M102 120 C102 66 498 66 498 120 L498 280 C498 336 102 336 102 280 Z M300 78 V224" />
      {#each [[540, 352, 16], [566, 330, 12], [452, 350, 13], [216, 170, 12], [390, 170, 14], [196, 250, 10], [410, 252, 11]] as [cx, cy, r]}
        <circle class="tree" {cx} {cy} {r} />
      {/each}
    </svg>

    {#each places as p, i}
      <button
        class={['place', { now: current === i, visited: visited[i] }]}
        style="left: {p.x}%; top: {p.y}%"
        aria-pressed={current === i}
        onclick={() => visit(i)}
      >
        <span class="emoji p-emoji">{p.emoji}</span>
        <span class="p-name">{p.name}</span>
        {#if visited[i]}<span class="tick">✓<span class="visually-hidden"> visited</span></span>{/if}
      </button>
    {/each}
  </div>

  <div class="side">
    <div class="info card">
      {#if place}
        {#key current}
          <div class="i-body">
            <div class="i-head"><span class="emoji i-emoji">{place.emoji}</span><h3>{place.name}</h3></div>
            <p class="i-line"><span class="emoji">🤖</span><span>{place.helps}</span></p>
            <p class="i-line check"><span class="emoji">👀</span><span>{place.check}</span></p>
          </div>
        {/key}
      {:else}
        <div class="i-empty">
          <span class="emoji i-emoji">🗺️</span>
          <p>Tap a place to see how AI helps there.</p>
        </div>
      {/if}
    </div>

    <div class="progress">
      <span>Places visited: <b>{count}</b> of {places.length}</span>
      <span class="dots" aria-hidden="true">
        {#each visited as v, i}<span class={['dot', { on: v, goal: i === completeAt - 1 }]}></span>{/each}
      </span>
    </div>

    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>
</div>

<style>
  .town {
    display: grid;
    grid-template-columns: minmax(0, 600px) minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }
  .map {
    position: relative;
    aspect-ratio: 600 / 400;
    border-radius: var(--radius-lg);
    overflow: hidden;
    box-shadow: var(--pop);
  }
  .land {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .sky {
    fill: color-mix(in srgb, var(--sky) 38%, var(--surface));
  }
  .sun,
  .tree,
  .grass,
  .water {
    stroke: #1b1838;
    stroke-width: 1.8;
  }
  .sun {
    fill: var(--sun);
  }
  .grass {
    fill: color-mix(in srgb, var(--mint) 48%, var(--surface));
  }
  .water {
    fill: color-mix(in srgb, var(--sky) 72%, var(--surface));
  }
  .field {
    fill: color-mix(in srgb, var(--sun) 45%, var(--surface));
  }
  .road {
    fill: none;
    stroke: #8d87ad;
    stroke-width: 22;
    stroke-linejoin: round;
  }
  .lane {
    fill: none;
    stroke: var(--surface);
    stroke-width: 2.5;
    stroke-dasharray: 10 10;
  }
  .tree {
    fill: color-mix(in srgb, var(--mint) 82%, #1b1838);
  }
  .place {
    position: absolute;
    translate: -50% -50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    width: 128px;
    min-height: 96px;
    padding: 8px 6px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast),
      box-shadow var(--dur-fast);
  }
  .place:hover {
    transform: translateY(-3px) scale(1.03);
  }
  .place.visited {
    border-color: color-mix(in srgb, var(--mint) 70%, var(--line));
  }
  .place.now {
    border-color: var(--accent);
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent) 30%, transparent), var(--shadow);
  }
  .p-emoji {
    font-size: 42px;
  }
  .p-name {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-tiny);
    line-height: 1.1;
    text-align: center;
  }
  .tick {
    position: absolute;
    top: -10px;
    right: -10px;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--mint);
    color: var(--mint-ink);
    font-weight: 800;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }

  .side {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .info {
    min-height: 220px;
    padding: 18px 20px;
  }
  .i-body {
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .i-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 8px;
  }
  .i-head h3 {
    margin: 0;
  }
  .i-emoji {
    font-size: 48px;
  }
  .i-line {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    margin: 0 0 10px;
    line-height: 1.35;
  }
  .i-line .emoji {
    font-size: 26px;
  }
  .i-line.check {
    padding: 8px 12px;
    border-radius: var(--radius-sm);
    background: var(--mint-soft);
    font-weight: 700;
  }
  .i-empty {
    display: grid;
    place-items: center;
    gap: 8px;
    min-height: 180px;
    text-align: center;
    color: var(--ink-soft);
  }
  .i-empty p {
    margin: 0;
  }
  .progress {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .dots {
    display: flex;
    gap: 6px;
  }
  .dot {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--line);
  }
  .dot.on {
    background: var(--mint);
  }
  .dot.goal {
    outline: 3px solid color-mix(in srgb, var(--accent) 60%, transparent);
    outline-offset: 2px;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 16px 8px 8px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--pop-sm);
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

  /* iPad held upright: the town above what Bit says. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .town {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
