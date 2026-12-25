<!--
  Teach Bit to tell apples from bananas. The child labels fruit; Bit guesses the
  mystery fruit using its three closest examples and says how sure it is. Then
  "Test Bit!" reveals whether the guesses were right, which is how Worlds 5 and 6
  show learning from examples, confidence, and bias from missing examples.

  props: { pool: string[], count: number, mystery: string[], completeAt: number,
           showMap?: boolean, fix?: boolean, seed?: number }
  metrics: { labelled, mysteryCorrect, mysteryTotal, fixedMistake }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { guess, makeBatch, type Example, type FruitKind } from '$lib/sims/fruit';
  import { sfx } from '$lib/sound';
  import FruitSvg from './parts/FruitSvg.svelte';
  import PatternMap from './parts/PatternMap.svelte';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const cfg = {
    pool: (props.pool as string[]) ?? ['apple:red', 'banana:yellow'],
    count: (props.count as number) ?? 8,
    mystery: (props.mystery as string[]) ?? ['apple:red'],
    completeAt: (props.completeAt as number) ?? 6,
    showMap: !!props.showMap,
    fix: !!props.fix,
    seed: (props.seed as number) ?? 11,
  };

  const queue = makeBatch(cfg.pool, cfg.count, cfg.seed);
  const mysteries = makeBatch(cfg.mystery, cfg.mystery.length, cfg.seed + 101, 1000);

  let examples = $state<Example[]>([]);
  let index = $state(0);
  let shaking = $state(false);
  let tested = $state(false);
  let peek = $state(cfg.showMap);
  let focus = $state(0);
  let message = $state('Is this an apple or a banana? Teach me!');
  let mistakes = 0;

  const current = $derived(queue[index] ?? null);
  const guesses = $derived(mysteries.map((m) => guess(examples, m)));
  const canTest = $derived(examples.length >= cfg.completeAt);
  const right = $derived(guesses.filter((g, i) => g.label === mysteries[i].kind).length);

  const sure = { none: "I don't know yet!", low: 'Not sure yet…', medium: 'Kind of sure', high: 'Very sure!' };
  const meter = { none: 0, low: 30, medium: 65, high: 100 };

  function label(choice: FruitKind) {
    if (!current || tested) return;
    if (choice !== current.kind) {
      mistakes += 1;
      shaking = true;
      setTimeout(() => (shaking = false), 450);
      sfx.soft();
      message = current.kind === 'apple' ? 'Look again! Apples are round.' : 'Look again! Bananas are long and curvy.';
      return;
    }
    examples = [...examples, { fruit: current, label: choice }];
    index += 1;
    sfx.chime();
    message =
      index >= queue.length
        ? 'All taught! Now let’s test me on the mystery fruit.'
        : examples.length === cfg.completeAt
          ? 'Thanks! You can test me now, or teach me more first.'
          : ['Got it!', 'Thanks!', 'I’m learning!', 'Ooh, another one!'][examples.length % 4];
  }

  function test() {
    tested = true;
    const allRight = right === mysteries.length;
    if (allRight) sfx.fanfare();
    else sfx.soft();
    message = allRight
      ? tier === 1
        ? 'I got them all right! Your examples taught me well.'
        : 'All correct: the examples covered every kind of fruit.'
      : 'Oops! I got one wrong. Why do you think that happened?';
    oncomplete({
      labelled: examples.length,
      mysteryCorrect: right,
      mysteryTotal: mysteries.length,
      fixedMistake: cfg.fix && allRight ? 1 : 0,
    });
  }

  const bitMood = $derived(tested ? (right === mysteries.length ? 'cheer' : 'oops') : examples.length === 0 ? 'think' : 'talk');
</script>

<div class="sorter">
  <section class="teach card">
    <h3>Teach Bit</h3>
    {#if current && !tested}
      <div class={["fruit", { shake: shaking }]}>
        {#key current.id}<div class="pop"><FruitSvg fruit={current} size={170} /></div>{/key}
      </div>
      <div class="baskets">
        <Button size="lg" variant="secondary" onclick={() => label('apple')}><span class="emoji">🧺</span> Apple</Button>
        <Button size="lg" variant="secondary" onclick={() => label('banana')}><span class="emoji">🧺</span> Banana</Button>
      </div>
    {:else}
      <div class="done-note">
        <span class="emoji big">🎉</span>
        <p>{examples.length} examples taught</p>
      </div>
    {/if}
    <div class="taught" role="group" aria-label="Examples taught">
      {#each examples as e (e.fruit.id)}<span class="mini"><FruitSvg fruit={e.fruit} size={40} /></span>{/each}
    </div>
    <p class="count">Examples: <b>{examples.length}</b> / {queue.length}</p>
  </section>

  <section class="guesses card">
    <div class="bit-row">
      <Bit size={tier === 1 ? 96 : 76} mood={bitMood} color={avatarColor} upgraded={tier === 2} />
      <div aria-live="polite">{#key message}<p class="say">{message}</p>{/key}</div>
    </div>

    <div class="mysteries">
      {#each mysteries as m, i (m.id)}
        {const g = $derived(guesses[i])}
        {const ok = $derived(g.label === m.kind)}
        <button class={['mystery', { sel: focus === i, ok: tested && ok, bad: tested && !ok }]} onclick={() => (focus = i)} aria-pressed={focus === i}>
          <FruitSvg fruit={m} size={70} mystery={!tested} />
          <span class="guess">
            <span class="g-label">{g.label ? `I think… ${g.label}!` : 'Hmm…'}</span>
            <span class="meter" aria-label="How sure: {sure[g.confidence]}"><span style="width: {meter[g.confidence]}%"></span></span>
            <span class="g-sure">{sure[g.confidence]}</span>
          </span>
          {#if tested}<span class="verdict">{ok ? '✓ Right' : `✗ It's ${m.kind === 'apple' ? 'an apple' : 'a banana'}`}</span>{/if}
        </button>
      {/each}
    </div>

    <div class="actions">
      {#if !tested}
        <Button variant="sun" onclick={test} disabled={!canTest}>Test Bit!</Button>
        {#if !canTest}<span class="muted">Teach {cfg.completeAt - examples.length} more first</span>{/if}
      {/if}
      <label class="peek"><input type="checkbox" bind:checked={peek} /> Peek inside Bit's brain</label>
    </div>

    {#if peek}
      <div class="brain">
        <PatternMap {examples} mystery={mysteries[focus]} neighbours={guesses[focus]?.neighbours ?? []} />
        <p class="muted small">Each dot is a fruit you taught (circles = apples, long shapes = bananas). The dashed lines show the 3 closest examples Bit uses to guess.</p>
      </div>
    {/if}
  </section>
</div>

<style>
  .sorter {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 20px;
    align-items: start;
  }
  .card {
    padding: 20px 22px;
  }
  h3 {
    margin: 0 0 6px;
  }
  .teach {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }
  .fruit {
    display: grid;
    place-items: center;
    width: 210px;
    height: 200px;
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--accent) 16%, var(--surface)), transparent 70%);
  }
  .pop {
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .shake {
    animation: wiggle 0.45s ease;
  }
  .baskets {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 14px;
  }
  .taught {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 2px;
    min-height: 44px;
  }
  .mini {
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .count {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .done-note {
    display: grid;
    place-items: center;
    height: 200px;
    text-align: center;
  }
  .big {
    font-size: 64px;
  }
  .bit-row {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 10px;
  }
  .say {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .mysteries {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .mystery {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 14px 8px 8px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    text-align: left;
    cursor: pointer;
  }
  .mystery.sel {
    border-color: color-mix(in srgb, var(--primary) 60%, var(--line));
  }
  .mystery.ok {
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .mystery.bad {
    border-color: var(--rose);
    background: var(--rose-soft);
  }
  .guess {
    flex: 1;
    display: grid;
    gap: 4px;
  }
  .g-label {
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .meter {
    height: 10px;
    border-radius: 9px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, var(--sun), var(--mint));
    transition: width var(--dur-slow) var(--ease-out);
  }
  .g-sure {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .verdict {
    font-family: var(--font-heading);
    font-weight: 600;
    white-space: nowrap;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    margin-top: 14px;
  }
  .peek {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .peek input {
    width: 22px;
    height: 22px;
    accent-color: var(--primary);
  }
  .brain {
    margin-top: 12px;
  }
  .muted {
    color: var(--ink-soft);
  }
  .small {
    font-size: var(--fs-tiny);
    margin: 6px 0 0;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .baskets {
      flex-wrap: wrap;
      justify-content: center;
      gap: 10px;
    }
  }
</style>
