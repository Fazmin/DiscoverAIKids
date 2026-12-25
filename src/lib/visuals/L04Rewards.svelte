<!--
  Lab 4, reinforcement learning: three doors with hidden chances of a prize. The agent mostly
  opens the door with the best average so far, and sometimes explores another.
-->
<script lang="ts">
  import { seeded } from '$lib/activities/types';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const CHANCE = [0.3, 0.75, 0.5];
  const EXPLORE = 0.2;
  let rnd = seeded(5);
  const fresh = () => CHANCE.map(() => ({ tries: 0, wins: 0 }));
  let doors = $state(fresh());
  let last = $state<{ i: number; won: boolean } | null>(null);
  const avg = (d: { tries: number; wins: number }) => (d.tries ? d.wins / d.tries : 0);
  const total = $derived(doors.reduce((s, d) => s + d.tries, 0));
  const best = $derived(doors.reduce((b, d, i) => (avg(d) > avg(doors[b]) ? i : b), 0));

  function tryDoor() {
    const untried = doors.findIndex((d) => !d.tries);
    const i = untried >= 0 ? untried : rnd() < EXPLORE ? Math.floor(rnd() * 3) : best;
    const won = rnd() < CHANCE[i];
    doors[i].tries++;
    if (won) doors[i].wins++;
    last = { i, won };
  }
  const many = (n: number) => {
    for (let k = 0; k < n; k++) tryDoor();
  };
  const note = $derived(
    total === 0
      ? 'Each door hides a different chance of a reward. The agent has to find out by trying.'
      : total < 20
        ? `Try ${total}: door ${'ABC'[last!.i]}, ${last!.won ? 'reward! +1' : 'nothing.'}`
        : `After ${total} tries the agent favours door ${'ABC'[best]}: nobody told it which was best.`,
  );
</script>

<Figure {tier} {color} {note} label="Learning by trying, with rewards">
  <div class="doors">
    {#each doors as d, i}
      <div class={['door', { now: last?.i === i, best: total >= 20 && best === i }]}>
        <span class="emoji" aria-hidden="true">{last?.i === i ? (last.won ? '🏆' : '💨') : '🚪'}</span>
        <b>Door {'ABC'[i]}</b>
        <span class="track" aria-hidden="true"><span style="height: {avg(d) * 100}%"></span></span>
        <span class="mono">{d.tries ? `${Math.round(avg(d) * 100)}%` : '?'}</span>
        <small>{d.tries} {d.tries === 1 ? 'try' : 'tries'}</small>
      </div>
    {/each}
  </div>
  {#snippet controls()}
    <button class="main" type="button" onclick={() => many(1)}>Try once</button>
    <button type="button" onclick={() => many(20)}>Try 20 times</button>
    <button type="button" disabled={!total} onclick={() => ((doors = fresh()), (last = null), (rnd = seeded(Date.now())))}>Forget</button>
  {/snippet}
</Figure>

<style>
  .doors {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .door {
    display: grid;
    justify-items: center;
    gap: 3px;
    padding: 8px 4px;
    border: 2px solid transparent;
    border-radius: 7px;
    background: var(--surface-2);
    font-size: 14px;
  }
  .door.now {
    border-color: var(--edge-quiet);
  }
  .door.best {
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .emoji {
    font-size: 32px;
    line-height: 1.2;
  }
  .track {
    display: flex;
    align-items: flex-end;
    width: 40px;
    height: 70px;
    border-radius: 5px;
    background: var(--surface);
    overflow: hidden;
  }
  .track span {
    width: 100%;
    background: var(--c);
    transition: height var(--dur) var(--ease-out);
  }
  small {
    color: var(--ink-soft);
  }
</style>
