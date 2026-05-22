<!--
  The Upgrade Loop (a pretend game, not a real prediction). Each robot helps build
  the next, slightly better one (a level meter fills). Sometimes a small mistake
  creeps in while building. The child adds "human check" gates on the builds:
  a check catches the mistake; without one it is copied into every later robot.
  Done after a full run where no mistake got through (checks on every build always
  work). "Play again" moves the sneaky mistakes to new places.

  props: { robots?: number, mistakesPerRun?: number, seed?: number }
  metrics: { checks, caught, runs }   // reported for each run with no mistakes getting through
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { FIRST, buildNext, mistakesFor, summary, type Robot } from '$lib/sims/upgrade';
  import { sfx } from '$lib/sound';
  import MiniRobot from './parts/MiniRobot.svelte';
  import type { ActivityProps } from './types';

  let { props, tier, color, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const count: number = Math.max(3, Math.min(6, props.robots ?? 6));
  // svelte-ignore state_referenced_locally
  const perRun: number = props.mistakesPerRun ?? 2;
  // svelte-ignore state_referenced_locally
  const seed: number = props.seed ?? 12;

  let run = $state(0);
  let robots = $state<Robot[]>([FIRST]);
  let checks = $state<boolean[]>(Array.from({ length: count + 1 }, () => false));
  let wins = 0;
  let message = $state({ mood: 'talk', text: 'Robot 1 can help build Robot 2. Add human checks, then tap Build!' });

  const mistakes = $derived(mistakesFor(run, count, perRun, seed));
  const built = $derived(robots.length);
  const done = $derived(built === count);
  const result = $derived(summary(robots));
  const slots = Array.from({ length: count }, (_, i) => i + 1);

  function toggle(n: number) {
    if (n <= built) return;
    checks[n] = !checks[n];
    sfx.pop();
    message = checks[n]
      ? { mood: 'talk', text: `A person will check Robot ${n} before it starts work.` }
      : { mood: 'think', text: `No check on Robot ${n}. Is that okay?` };
  }

  function build() {
    if (done) return;
    const n = built + 1;
    const r = buildNext(robots[n - 2], mistakes[n], checks[n]);
    robots = [...robots, r];
    if (r.caught) {
      sfx.chime();
      message = { mood: 'cheer', text: `A person checked Robot ${n} and caught a sneaky mistake! Fixed.` };
    } else if (r.mistake) {
      sfx.soft();
      message = { mood: 'oops', text: `Oops! A tiny mistake got into Robot ${n}. The robots after it will copy it.` };
    } else if (r.bugs > 0) {
      sfx.pop();
      message = { mood: 'think', text: `Robot ${n} is better, but it copied the old mistake.` };
    } else {
      sfx.pop();
      message = { mood: 'talk', text: r.checked ? `Robot ${n} is a bit better. A person checked it: all good!` : `Robot ${n - 1} helped build Robot ${n}. It’s a bit better!` };
    }
    if (n === count) finish();
  }

  function finish() {
    const s = summary(robots);
    if (s.snuckIn > 0) {
      sfx.soft();
      message = {
        mood: 'oops',
        text: `${s.snuckIn === 1 ? 'A mistake' : `${s.snuckIn} mistakes`} got through. Mistakes can come at any step. Add more checks and play again!`,
      };
      return;
    }
    wins += 1;
    sfx.fanfare();
    message = { mood: 'cheer', text: 'Every robot got better, and people caught every mistake. People stay in charge!' };
    oncomplete({ checks: s.checks, caught: s.caught, runs: wins });
  }

  function again() {
    run += 1;
    robots = [FIRST];
    sfx.pop();
    message = { mood: 'talk', text: 'New game! The sneaky mistakes may come at new steps. Where will you add checks?' };
  }
</script>

<div class="loop tier-{tier}">
  <div class="top">
    <span class="pretend chip"><span class="emoji">🎲</span> A pretend game, not a real prediction</span>
    <span class="legend chip"><span class="emoji">🧑‍🔬</span> = a person checks</span>
  </div>

  <div class="chain">
    {#each slots as n}
      {const r = $derived(robots[n - 1])}
      {#if n > 1}
        <div class="link">
          <span class="arrow" aria-hidden="true">➜</span>
          <button
            class={['gate', { on: checks[n], locked: n <= built }]}
            aria-pressed={checks[n]}
            aria-label="Human check on Robot {n}"
            disabled={n <= built}
            onclick={() => toggle(n)}
          >
            <span class="emoji">{checks[n] ? '🧑‍🔬' : '➕'}</span>
          </button>
          <span class="g-note">
            {#if r?.caught}<span class="caught">Caught!</span>{:else if checks[n]}check{:else}&nbsp;{/if}
          </span>
        </div>
      {/if}
      <div class={['bot', { ghost: !r, buggy: (r?.bugs ?? 0) > 0, fresh: r && n === built && n > 1 }]}>
        <MiniRobot level={n} {color} ghost={!r} size={tier === 1 ? 70 : 60} />
        <span class="b-name">Robot {n}</span>
        <span class="meter"><span style="width: {r ? (n / count) * 100 : 0}%"></span></span>
        {#if r}<span class="visually-hidden">Level {n} of {count}</span>{/if}
        {#if r && r.bugs > 0}
          <span class="bugs"><span class="emoji" aria-hidden="true">{'🐛'.repeat(r.bugs)}</span><span class="visually-hidden">{r.bugs} {r.bugs === 1 ? 'mistake' : 'mistakes'}</span></span>
        {/if}
      </div>
    {/each}
  </div>

  <div class="controls">
    {#if !done}
      <Button size="lg" class="build" onclick={build}><span class="emoji">🔧</span> Build Robot {built + 1}</Button>
    {:else}
      <span class="sum chip"><span class="emoji">👀</span> Caught: {result.caught}</span>
      <span class="sum chip"><span class="emoji">🐛</span> Got through: {result.snuckIn}</span>
      <Button variant={result.snuckIn > 0 ? 'primary' : 'secondary'} size="lg" class="again" onclick={again}>Play again</Button>
    {/if}
  </div>

  <div class="say" aria-live="polite">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    {#key message.text}<p class="say-text">{message.text}</p>{/key}
  </div>
</div>

<style>
  .loop {
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
  }
  .top {
    display: flex;
    justify-content: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .pretend {
    background: var(--sun-soft);
    color: var(--amber-ink);
  }
  .chain {
    display: flex;
    /* Wraps only when the window is too narrow for the whole chain (an upright iPad). */
    flex-wrap: wrap;
    row-gap: 12px;
    align-items: stretch;
    justify-content: center;
    gap: 6px;
    padding: 16px 12px;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
  }
  .bot {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    width: 104px;
    padding: 8px 6px;
    border: 3px solid transparent;
    border-radius: var(--radius);
    background: var(--surface-2);
  }
  .bot.ghost {
    background: transparent;
    border: 3px dashed var(--line);
  }
  .bot.fresh {
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .bot.buggy {
    border-color: color-mix(in srgb, var(--rose) 60%, transparent);
    background: color-mix(in srgb, var(--rose) 8%, var(--surface-2));
  }
  .b-name {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-tiny);
  }
  .meter {
    width: 80%;
    height: 10px;
    border-radius: 9px;
    background: var(--line);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, var(--sun), var(--mint));
    transition: width var(--dur-slow) var(--ease-out);
  }
  .bugs {
    position: absolute;
    top: -12px;
    right: -6px;
    padding: 2px 6px;
    border-radius: var(--radius-pill);
    background: var(--rose-soft);
    font-size: 18px;
    box-shadow: var(--shadow-sm);
    animation: wiggle 0.45s ease;
  }
  .link {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 66px;
  }
  .arrow {
    color: var(--ink-faint);
    font-size: 22px;
    line-height: 1;
  }
  .gate {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border: 3px dashed color-mix(in srgb, var(--accent) 60%, var(--line));
    border-radius: 50%;
    background: var(--surface);
    font-size: 28px;
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      background var(--dur-fast);
  }
  .gate:hover:not(:disabled) {
    transform: scale(1.08);
  }
  .gate.on {
    border-style: solid;
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .gate:disabled {
    cursor: default;
    opacity: 0.75;
  }
  .g-note {
    min-height: 1.3em;
    font-size: var(--fs-tiny);
    font-weight: 700;
    color: var(--ink-soft);
  }
  .caught {
    color: var(--mint-ink);
    background: var(--mint-soft);
    padding: 0 6px;
    border-radius: var(--radius-pill);
  }
  :global([data-theme='dark']) .caught {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .sum {
    font-size: var(--fs-small);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 18px 8px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    align-self: center;
    max-width: 820px;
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

</style>
