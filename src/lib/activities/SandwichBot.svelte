<!--
  Sandwich Bot: a very literal robot follows the child's steps, exactly. Tap step cards
  to add them to the numbered list (tap a listed step to send it back), then press Run.
  The robot acts the steps out one by one. A step that comes too early makes it do
  something silly (and stop), so the child fixes the order and runs it again.

  props: {
    goal: { text, emoji },                      // what the steps make
    steps: [{ id, text, emoji, needs?: [ids], oops?, done? }],   // written in a correct order
    start?: [ids],                              // a preset (buggy) list to fix
    seed?: number
  }
    needs: steps that must already have happened · oops: the silly result if they haven't
           (a line, or { missingStepId: line })
  metrics: { runs, oops, bugsFixed }
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { oopsLine, runRecipe, type RecipeStep } from '$lib/sims/recipe';
  import { sfx } from '$lib/sound';
  import { runner } from './parts/motion';
  import { seeded, shuffled, type ActivityProps } from './types';

  type Status = 'edit' | 'running' | 'oops' | 'short' | 'done';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const steps: RecipeStep[] = (props.steps ?? []).filter((s: RecipeStep) => s && s.id && s.text);
  // svelte-ignore state_referenced_locally
  const goal: { text: string; emoji?: string } = props.goal ?? { text: 'sandwich', emoji: '🥪' };
  // svelte-ignore state_referenced_locally
  const start: string[] = (props.start ?? []).filter((id: string) => steps.some((s) => s.id === id));
  // svelte-ignore state_referenced_locally
  const seed: number = props.seed ?? 5;

  const byId = new Map(steps.map((s) => [s.id, s]));
  const textOf = (id: string) => byId.get(id)?.text ?? '';
  // Shuffle the cards, but never into the right order already.
  let deck = shuffled(steps, seeded(seed * 7919 + steps.length));
  if (steps.length > 1 && deck.every((s, i) => s.id === steps[i].id)) deck = [...deck].reverse();

  let list = $state<string[]>([...start]);
  let status = $state<Status>('edit');
  let at = $state(-1);
  let badAt = $state(-1);
  let made = $state<string[]>([]);
  let message = $state({
    mood: 'talk',
    text: start.length ? 'Here is my list. Press Run to see what I do!' : 'Tap the steps in order. I will do exactly what they say!',
  });
  let tip = $state('');
  let runs = 0;
  let oopses = 0;

  const pool = $derived(deck.filter((s) => !list.includes(s.id)));
  const running = $derived(status === 'running');
  const locked = $derived(running || status === 'done');

  const timer = runner();
  onDestroy(() => timer.stop());

  function edited() {
    timer.stop();
    status = 'edit';
    at = -1;
    badAt = -1;
    made = [];
    tip = '';
  }

  function addStep(id: string) {
    if (locked) return;
    list = [...list, id];
    edited();
    sfx.pop();
    message = { mood: 'talk', text: list.length === steps.length ? 'All the steps are on my list. Press Run!' : `Step ${list.length}: ${byId.get(id)?.text}.` };
  }

  function removeStep(i: number) {
    if (locked) return;
    list = list.filter((_, k) => k !== i);
    edited();
    sfx.pop();
    message = { mood: 'talk', text: 'Step sent back. Put it where it belongs!' };
  }

  function clearAll() {
    if (locked) return;
    list = [];
    edited();
    sfx.pop();
    message = { mood: 'talk', text: 'Empty list! Tap the steps in order.' };
  }

  async function run() {
    if (locked || list.length === 0) return;
    const r = timer.start();
    const result = runRecipe(steps, list);
    runs += 1;
    status = 'running';
    made = [];
    badAt = -1;
    tip = '';
    for (let i = 0; i < result.failAt; i++) {
      const s = byId.get(list[i])!;
      at = i;
      message = { mood: 'talk', text: `Step ${i + 1}: ${s.done ?? s.text + '. Done!'}` };
      sfx.pop();
      if (!(await r.wait(900))) return;
      made = [...made, s.id];
    }
    at = -1;
    if (result.status === 'oops') {
      const s = byId.get(list[result.failAt])!;
      at = result.failAt;
      badAt = result.failAt;
      oopses += 1;
      status = 'oops';
      sfx.soft();
      message = { mood: 'oops', text: oopsLine(s, result.missing) };
      tip = `What has to happen before step ${result.failAt + 1}? Fix the order, then Run again.`;
      return;
    }
    if (result.status === 'short') {
      status = 'short';
      sfx.soft();
      message = { mood: 'think', text: `I did every step on my list. But where is the ${goal.text.toLowerCase()}?` };
      tip = 'Is a step missing? Add it and press Run again.';
      return;
    }
    status = 'done';
    sfx.fanfare();
    message = { mood: 'cheer', text: `Ta-da! ${goal.text}! I followed your steps exactly.` };
    oncomplete({ runs, oops: oopses, bugsFixed: start.length ? 1 : 0 });
  }

  // Where each finished step's picture lands on the table.
  const SPOTS = [
    [70, 150],
    [130, 160],
    [250, 160],
    [310, 150],
    [100, 118],
    [280, 118],
    [190, 108],
  ];
  const spot = (i: number) => SPOTS[i % SPOTS.length];
  const armX = $derived(at >= 0 ? (at === badAt ? 190 : spot(at)[0]) : 352);
  const armDown = $derived(running && at >= 0);
</script>

<div class="sandwich tier-{tier}" data-status={status}>
  <section class="col pool-col">
    <p class="eyebrow">Step cards</p>
    <div class="pool" role="group" aria-label="Step cards">
      {#each pool as s (s.id)}
        <button class="step-card" data-step={s.id} onclick={() => addStep(s.id)} disabled={locked} aria-label="Add step: {s.text}">
          {#if s.emoji}<span class="emoji s-emoji">{s.emoji}</span>{/if}
          <span class="s-text">{s.text}</span>
        </button>
      {/each}
      {#if pool.length === 0}<p class="empty">Every card is on the list.</p>{/if}
    </div>
  </section>

  <section class="col list-col">
    <p class="eyebrow">Robot's list · tap a step to send it back</p>
    <ol class="list" aria-label="The robot's list of steps">
      {#each list as id, i (id)}
        <li>
          <button class={['listed', { now: at === i, bad: badAt === i, ok: made.includes(id) }]} data-step={id} onclick={() => removeStep(i)} disabled={locked} aria-label="Step {i + 1}: {textOf(id)}. Tap to send it back">
            <span class="n">{i + 1}</span>
            {#if byId.get(id)?.emoji}<span class="emoji l-emoji">{byId.get(id)?.emoji}</span>{/if}
            <span class="s-text">{textOf(id)}</span>
            {#if made.includes(id)}<span class="tick" aria-hidden="true">✓</span>{/if}
          </button>
        </li>
      {/each}
      {#if list.length === 0}
        <li class="placeholder">Tap a step card to put it here.</li>
      {/if}
    </ol>
    <div class="controls">
      <Button class="run-btn" variant="success" size="lg" onclick={run} disabled={locked || list.length === 0}><Icon name="play" /> Run</Button>
      <Button class="clear-btn" variant="secondary" onclick={clearAll} disabled={locked}><Icon name="retry" /> Clear</Button>
    </div>
  </section>

  <section class="col stage-col card">
    <svg class="scene" viewBox="0 0 380 210" role="img" aria-label="The robot's kitchen table">
      <rect class="rail" x="10" y="8" width="360" height="12" rx="6" />
      <g class="arm" style="transform: translateX({armX}px)">
        <rect class="arm-bar" x="-7" y="14" width="14" height={armDown ? 96 : 60} rx="7" />
        <g style="transform: translateY({armDown ? 36 : 0}px)" class="gripper">
          <circle cx="0" cy="80" r="13" />
          <path d="M-12 86 l-6 14 M12 86 l6 14" stroke-width="6" stroke-linecap="round" />
        </g>
      </g>
      <rect class="table" x="0" y="168" width="380" height="42" rx="10" />
      <ellipse class="plate" cx="190" cy="168" rx="70" ry="12" />
      {#each made as id, i (id)}
        <text class="emoji item" x={spot(i)[0]} y={spot(i)[1]} text-anchor="middle" font-size="40">{byId.get(id)?.emoji ?? '✅'}</text>
      {/each}
      {#if status === 'oops' && badAt >= 0}
        <text class="emoji item wobble" x="190" y="150" text-anchor="middle" font-size="54">{byId.get(list[badAt])?.emoji ?? '❓'}</text>
        <text class="emoji item" x="232" y="112" text-anchor="middle" font-size="34">❓</text>
      {/if}
      {#if status === 'done'}
        <text class="emoji item goal" x="190" y="158" text-anchor="middle" font-size="84">{goal.emoji ?? '🎉'}</text>
      {/if}
    </svg>
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <div>
        {#key message.text}<p class="say-text">{message.text}</p>{/key}
        {#if tip}<p class="tip">{tip}</p>{/if}
      </div>
    </div>
  </section>
</div>

<style>
  .sandwich {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1fr) minmax(0, 1.15fr);
    gap: 18px;
    align-items: start;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .eyebrow {
    margin: 0;
  }
  .pool,
  .list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .step-card,
  .listed {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 64px;
    padding: 6px 12px;
    border: 3px solid var(--line);
    border-radius: var(--radius-sm);
    background: var(--surface);
    color: var(--ink);
    text-align: left;
    cursor: pointer;
    box-shadow: var(--shadow-sm);
    animation: pop-in var(--dur) var(--ease-spring) both;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
  }
  .step-card:hover:not(:disabled),
  .listed:hover:not(:disabled) {
    transform: translateY(-2px);
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .step-card:disabled,
  .listed:disabled {
    cursor: default;
  }
  .s-emoji,
  .l-emoji {
    font-size: 30px;
  }
  .s-text {
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--fs-small);
    line-height: 1.2;
  }
  .listed {
    border-style: solid;
    background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  }
  .listed.now {
    border-color: var(--sun);
    box-shadow: 0 0 0 4px var(--sun-soft);
  }
  .listed.ok {
    border-color: var(--mint);
  }
  .listed.bad {
    border-color: var(--rose);
    background: var(--rose-soft);
    animation: wiggle 0.45s ease;
  }
  .n {
    display: grid;
    place-items: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--surface);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: var(--fs-tiny);
  }
  .tick {
    margin-left: auto;
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
    font-weight: 700;
  }
  .placeholder,
  .empty {
    display: grid;
    place-items: center;
    min-height: 64px;
    padding: 8px 12px;
    border: 3px dashed var(--line);
    border-radius: var(--radius-sm);
    color: var(--ink-faint);
    font-size: var(--fs-small);
    text-align: center;
    margin: 0;
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 6px;
  }
  .stage-col {
    padding: 14px;
    gap: 10px;
  }
  .scene {
    width: 100%;
    height: auto;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--accent) 10%, var(--surface-2));
  }
  .rail {
    fill: var(--line);
  }
  .arm {
    transition: transform 420ms var(--ease-out);
  }
  .arm-bar {
    fill: color-mix(in srgb, var(--accent) 70%, var(--ink));
    transition: height 300ms var(--ease-out);
  }
  .gripper {
    transition: transform 300ms var(--ease-out);
  }
  .gripper circle {
    fill: color-mix(in srgb, var(--accent) 70%, var(--ink));
  }
  .gripper path {
    stroke: color-mix(in srgb, var(--accent) 70%, var(--ink));
    fill: none;
  }
  .table {
    fill: color-mix(in srgb, var(--sun) 45%, var(--surface));
  }
  .plate {
    fill: var(--surface);
    stroke: var(--line);
    stroke-width: 3;
  }
  .item {
    animation: pop-in var(--dur) var(--ease-spring) both;
    transform-box: fill-box;
    transform-origin: center;
  }
  .wobble {
    animation: wiggle 0.6s ease 2;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .tip {
    margin: 4px 0 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }
</style>
