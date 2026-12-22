<!--
  Real or Fake? A picture detective game. Each pretend photo (drawn in code) has
  places to look closer: tap them to find clues that a picture was made or changed
  with AI (six legs, melted letters, a wrong-way shadow…). Then decide: real or fake?
  "Not sure" models the habit we want: ask a grown-up, and look closer together
  (it shows where to look). Some pictures are real and have no clues at all.

  props: { scenes?: string[] }   // scene ids from $lib/sims/detective, in order
  metrics: { clues, scenes }     // clues found by tapping (best run), pictures decided
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { SCENES, VIEW, sceneById, truth, type Scene, type Spot, type Verdict } from '$lib/sims/detective';
  import { sfx } from '$lib/sound';
  import DetectiveScene from './parts/DetectiveScene.svelte';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const scenes: Scene[] = ((props.scenes as string[] | undefined)?.map(sceneById).filter(Boolean) as Scene[] | undefined) ?? SCENES;

  let index = $state(0);
  let looked = $state<string[]>([]);
  let hints = $state(false);
  let decided = $state(false);
  let wobble = $state(false);
  let clues = $state(0);
  let finished = $state(false);
  let message = $state({ mood: 'talk', text: 'Tap anything that looks strange. Then decide: real or fake?' });

  const scene = $derived(scenes[index]);
  const foundHere = $derived(scene.spots.filter((s) => s.clue && looked.includes(s.id)).length);
  const isLast = $derived(index === scenes.length - 1);

  const pos = (s: Spot) =>
    `left: ${((s.x - s.r) / VIEW.w) * 100}%; top: ${((s.y - s.r) / VIEW.h) * 100}%; width: ${((2 * s.r) / VIEW.w) * 100}%;`;

  function look(s: Spot) {
    const first = !looked.includes(s.id);
    if (first) looked = [...looked, s.id];
    if (s.clue) {
      sfx.chime();
      message = { mood: 'cheer', text: first ? `A clue! ${s.say}` : s.say };
      if (first) {
        clues += 1;
        if (finished) oncomplete({ clues, scenes: scenes.length });
      }
    } else {
      sfx.pop();
      message = { mood: 'talk', text: s.say };
    }
  }

  function lookElsewhere() {
    sfx.pop();
    message = { mood: 'think', text: decided ? 'That part looks okay.' : 'That part looks okay to me. Keep looking!' };
  }

  function decide(v: Verdict | 'unsure') {
    if (decided) return;
    if (v === 'unsure') {
      hints = true;
      sfx.pop();
      message = { mood: 'talk', text: 'Good idea! When you’re not sure, ask a grown-up. Let’s look closer together.' };
      return;
    }
    if (v !== truth(scene)) {
      hints = true;
      wobble = true;
      setTimeout(() => (wobble = false), 460);
      sfx.soft();
      message =
        truth(scene) === 'fake'
          ? { mood: 'think', text: 'Look closer! Something in this picture looks strange.' }
          : { mood: 'think', text: 'Hmm, I can’t find any clues here. Not every picture is fake!' };
      return;
    }
    decided = true;
    hints = false;
    sfx.chime();
    message = { mood: 'cheer', text: scene.right };
    if (isLast && !finished) {
      finished = true;
      sfx.fanfare();
      message = { mood: 'cheer', text: `${scene.right} Great detective work! If you’re ever not sure, ask a grown-up.` };
      oncomplete({ clues, scenes: scenes.length });
    }
  }

  function nextPicture() {
    if (isLast) return;
    index += 1;
    looked = [];
    hints = false;
    decided = false;
    sfx.pop();
    message = { mood: 'talk', text: `Picture ${index + 1}: ${scenes[index].title}. Look closely!` };
  }
</script>

<div class="detective tier-{tier}">
  <div class={['photo', { wobble }]}>
    <div class="pic">
      {#key scene.id}<DetectiveScene id={scene.id} title={scene.title} />{/key}
      <button class="elsewhere" aria-label="Look at another part of the picture" onclick={lookElsewhere}></button>
      {#each scene.spots as s (scene.id + s.id)}
        {const seen = $derived(looked.includes(s.id))}
        <button
          class={['spot', { hinted: hints && !seen, seen, found: seen && s.clue, fine: seen && !s.clue, reveal: decided && s.clue && !seen }]}
          data-clue={s.clue ? '' : undefined}
          style={pos(s)}
          aria-label="Look at {s.label}"
          onclick={() => look(s)}
        >
          {#if seen && s.clue}<span class="mark">!</span>{:else if seen}<span class="mark">✓</span>{:else if hints}<span class="mark emoji">🔍</span>{/if}
        </button>
      {/each}
      {#if decided}
        {#key scene.id}
          <span class={['stamp', truth(scene)]} aria-hidden="true">{truth(scene) === 'fake' ? 'FAKE' : 'REAL'}</span>
        {/key}
      {/if}
    </div>
  </div>

  <div class="panel">
    <div class="head">
      <span class="eyebrow">Picture {index + 1} of {scenes.length}</span>
      <h3>{scene.title}</h3>
      <div class="dots" aria-hidden="true">
        {#each scenes as _, i}<span class={['dot', { now: i === index, past: i < index || (i === index && decided) }]}></span>{/each}
      </div>
      <p class="found"><span class="emoji">🔍</span> Clues found: <b>{foundHere}</b></p>
    </div>

    {#if !decided}
      <div class="verdicts">
        <button class="verdict v-real" onclick={() => decide('real')}><span class="emoji">📷</span><span>Real</span></button>
        <button class="verdict v-fake" onclick={() => decide('fake')}><span class="emoji">🎭</span><span>Fake</span></button>
        <button class="verdict v-unsure" onclick={() => decide('unsure')}><span class="emoji">🤔</span><span>Not sure</span></button>
      </div>
    {:else if !isLast}
      <Button size="lg" class="next-pic" onclick={nextPicture}>Next picture ➜</Button>
    {:else}
      <p class="all-done"><span class="emoji">🎉</span> All pictures checked!</p>
    {/if}

    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>
</div>

<style>
  .detective {
    display: grid;
    grid-template-columns: minmax(0, 560px) minmax(0, 1fr);
    gap: 22px;
    align-items: start;
  }
  .photo {
    padding: 10px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--pop);
  }
  .photo.wobble {
    animation: wiggle 0.45s ease;
  }
  .pic {
    position: relative;
    aspect-ratio: 400 / 280;
    border-radius: calc(var(--radius) - 10px);
    overflow: hidden;
  }
  .elsewhere {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    border: none;
    background: transparent;
    cursor: zoom-in;
  }
  .elsewhere:focus-visible {
    outline-offset: -6px;
  }
  .spot {
    position: absolute;
    aspect-ratio: 1;
    display: grid;
    place-items: center;
    padding: 0;
    border: 4px dashed transparent;
    border-radius: 50%;
    background: transparent;
    cursor: zoom-in;
    transition:
      border-color var(--dur-fast),
      background var(--dur-fast),
      transform var(--dur-fast) var(--ease-spring);
  }
  .spot:hover,
  .spot:focus-visible {
    border-color: color-mix(in srgb, white 80%, transparent);
    background: rgb(255 255 255 / 0.12);
  }
  .spot.hinted {
    border-color: var(--sun);
    background: rgb(255 255 255 / 0.18);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .spot.reveal {
    border: 4px solid var(--rose);
    background: rgb(255 255 255 / 0.15);
  }
  .spot.found {
    border: 5px solid var(--rose);
    background: rgb(255 107 139 / 0.12);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .spot.fine {
    border: 4px solid var(--mint);
    background: rgb(43 182 115 / 0.1);
  }
  .mark {
    position: absolute;
    top: -6px;
    right: -6px;
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
    box-shadow: var(--pop-sm);
  }
  .found .mark {
    background: var(--rose);
    color: #3a0a16;
  }
  .fine .mark {
    background: var(--mint);
    color: var(--mint-ink);
  }
  .stamp {
    position: absolute;
    right: 3%;
    bottom: 5%;
    rotate: -10deg;
    padding: 2px 16px;
    border: 5px solid currentColor;
    border-radius: 12px;
    background: rgb(255 255 255 / 0.88);
    font-family: var(--font-heading);
    font-size: 34px;
    font-weight: 700;
    letter-spacing: 0.08em;
    pointer-events: none;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .stamp.fake {
    color: #c2185b;
  }
  .stamp.real {
    color: #1b7f4e;
  }

  .panel {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .head h3 {
    margin: 2px 0 6px;
  }
  .dots {
    display: flex;
    gap: 8px;
  }
  .dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--line);
  }
  .dot.now {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
  }
  .dot.past {
    background: var(--accent);
  }
  .found {
    margin: 8px 0 0;
    color: var(--ink-soft);
  }
  .verdicts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }
  .verdict {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-height: 92px;
    padding: 8px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
  }
  .verdict .emoji {
    font-size: 34px;
  }
  .verdict:hover {
    transform: translateY(-3px);
    border-color: var(--accent);
  }
  .v-unsure {
    background: var(--surface-2);
  }
  .panel :global(.next-pic) {
    align-self: flex-start;
  }
  .all-done {
    margin: 0;
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: var(--fs-h3);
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

  /* iPad held upright: the picture above the clues. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .detective {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
