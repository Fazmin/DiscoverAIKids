<!--
  Feed Loop (Lab 12): a toy model of an engagement-only feed. A pretend viewer, Robin,
  has real interests (the chance of watching each topic). The app only sees what Robin
  did with the posts it chose to show, and gives tomorrow's 10 slots mostly to whatever
  did best so far. A stacked bar per day shows the feed narrowing; a table compares
  what the app believes with Robin's real interests.

  watch mode: step day by day (or play all 20 days) and watch the loop narrow the feed.
  Goal: reach day 20.

  control mode: take control. "Explore" keeps a share of slots for topics shown least;
  "Follow" guarantees a slot to topics Robin picks. The 20-day chart redraws live.
  Goal: on day 20 the feed still includes all of Robin's real interests.

  props: { mode?: 'watch' | 'control', days?: number }   // default 'watch', 20 days
  metrics (watch):   { days, topicsFirst, topicsLast }
  metrics (control): { covered, explore (%), followed, minutes (over all days) }
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { INTERESTS, SLOTS, TOPICS, likes, runFeed } from '$lib/sims/feed';
  import { sfx } from '$lib/sound';
  import { pace } from './parts/motion';
  import type { ActivityProps } from './types';

  let { props, tier, color, avatarColor, oncomplete }: ActivityProps = $props();
  // svelte-ignore state_referenced_locally
  const control = props.mode === 'control';
  // svelte-ignore state_referenced_locally
  const DAYS = Math.max(10, Math.min(30, Number(props.days) || 20));

  const COLORS = ['var(--coral)', 'var(--sky)', 'var(--primary)', 'var(--rose)', 'var(--mint)', 'var(--sun)'];
  const liked = likes();

  let explore = $state(0);
  let follow = $state<number[]>([]);
  const days = $derived(runFeed(DAYS, { explore: explore / 100, follow }));
  let upTo = $state(control ? DAYS : 1);
  const visibleDays = $derived(days.slice(0, upTo));
  const today = $derived(visibleDays.at(-1)!);
  const total = $derived(visibleDays.reduce((a, d) => a + d.minutes, 0));

  let message = $state({
    mood: 'talk',
    text: control
      ? 'Robin enjoys gaming, science, music and art. Use the settings so that on day 20 the feed still has all four.'
      : 'Day 1: the app knows nothing about Robin yet, so it shows a mix. Press Next day and watch what it learns.',
  });
  let finished = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));

  // ---------------------------------------------------------------- watch mode
  function nextDay() {
    if (upTo >= DAYS) return;
    upTo += 1;
    sfx.pop();
    narrate();
  }

  function playAll() {
    clearTimeout(timer);
    const step = () => {
      if (upTo >= DAYS) return;
      upTo += 1;
      if (upTo < DAYS) timer = setTimeout(step, pace(160));
      else narrate();
    };
    sfx.pop();
    step();
  }

  function restart() {
    clearTimeout(timer);
    upTo = 1;
    sfx.pop();
    message = { mood: 'talk', text: 'Back to day 1: a fresh start, with a mix of everything.' };
  }

  function narrate() {
    const d = today;
    const topName = TOPICS[d.slots.indexOf(Math.max(...d.slots))].name.toLowerCase();
    if (upTo >= DAYS) {
      sfx.chime();
      const missing = liked.filter((t) => d.slots[t] === 0).map((t) => TOPICS[t].name.toLowerCase());
      message = {
        mood: 'think',
        text: `Day ${upTo}: ${d.topics} topic${d.topics === 1 ? '' : 's'}, mostly ${topName}. Watch time went up from ${days[0].minutes.toFixed(0)} to ${d.minutes.toFixed(0)} min a day, but ${missing.join(' and ')} vanished, even though Robin likes them. The app stopped showing them, so it never found out.`,
      };
      if (!finished && !control) {
        finished = true;
        sfx.fanfare();
        oncomplete({ days: upTo, topicsFirst: days[0].topics, topicsLast: d.topics });
      }
      return;
    }
    message = {
      mood: 'talk',
      text:
        upTo <= 3
          ? `Day ${upTo}: Robin watched ${topName} posts most often, so the app gives ${topName} more slots.`
          : `Day ${upTo}: ${d.topics} topic${d.topics === 1 ? '' : 's'} left. More ${topName} means more chances to watch ${topName}, which means more ${topName}…`,
    };
  }

  // ---------------------------------------------------------------- control mode
  function changed() {
    sfx.pop();
    const last = days[DAYS - 1];
    const missing = liked.filter((t) => last.slots[t] === 0).map((t) => TOPICS[t].name.toLowerCase());
    const plain = runFeed(DAYS);
    const cost = plain.reduce((a, d) => a + d.minutes, 0) - days.reduce((a, d) => a + d.minutes, 0);
    if (!missing.length) {
      message = {
        mood: 'cheer',
        text: `Day ${DAYS} still has all four of Robin's interests. Total watch time is ${cost > 0 ? `${cost.toFixed(0)} min lower` : 'about the same'} than engagement-only, and the feed matches what Robin actually likes.`,
      };
      if (!finished) sfx.fanfare();
      finished = true;
      oncomplete({ covered: liked.length, explore, followed: follow.length, minutes: Math.round(days.reduce((a, d) => a + d.minutes, 0)) });
    } else {
      message = {
        mood: 'think',
        text: `On day ${DAYS} the feed is missing ${missing.join(' and ')}. ${explore > 0 && !follow.length ? 'Exploring adds variety, but not always what Robin likes. Try following a topic.' : 'Try exploring more, or follow the missing topics.'}`,
      };
    }
  }

  function toggleFollow(t: number) {
    follow = follow.includes(t) ? follow.filter((x) => x !== t) : [...follow, t].sort();
    changed();
  }

  // ---------------------------------------------------------------- chart
  const CW = 560;
  const CH = 236;
  const L = 46;
  const B = 24;
  const T = 18;
  const bw = (CW - L - 6) / DAYS;
  const y = (slots: number) => CH - B - (slots / SLOTS) * (CH - B - T);
  const pct = (v: number) => `${Math.round(v * 100)}%`;
</script>

<div class={['feed-loop', { control }]} style="--c: {color}" data-day={upTo} data-days={DAYS}>
  <div class="card chart-card">
    <p class="eyebrow">Robin's feed, day by day · toy model, not a real app</p>
    <svg viewBox="0 0 {CW} {CH}" role="img" aria-label="Stacked bars: posts per topic in each day's feed of 10. Day {upTo} has {today.topics} topics.">
      {#each [0, 5, 10] as v}
        <line x1={L} x2={CW - 4} y1={y(v)} y2={y(v)} class="gridline" />
        <text x={L - 6} y={y(v) + 4} text-anchor="end" class="tick">{v}</text>
      {/each}
      <text x="12" y={(CH - B + T) / 2} text-anchor="middle" class="axis" transform="rotate(-90 12 {(CH - B + T) / 2})">posts in feed (of 10)</text>
      {#each days as d, i}
        {const x = $derived(L + 3 + i * bw)}
        {#if i < upTo}
          {const tops = $derived(d.slots.map((_, t) => d.slots.slice(0, t).reduce((a, b) => a + b, 0)))}
          {#each d.slots as n, t}
            {#if n > 0}
              <rect x={x + 2} y={y(tops[t] + n)} width={bw - 4} height={y(tops[t]) - y(tops[t] + n)} style="fill: {COLORS[t]}" class="seg" />
              {#if n >= 4}<text x={x + bw / 2} y={(y(tops[t]) + y(tops[t] + n)) / 2 + 5} text-anchor="middle" class="emoji seg-emoji">{TOPICS[t].emoji}</text>{/if}
            {/if}
          {/each}
          <text x={x + bw / 2} y={T - 5} text-anchor="middle" class="count">{d.topics}</text>
        {:else}
          <rect x={x + 2} y={y(SLOTS)} width={bw - 4} height={y(0) - y(SLOTS)} class="future" />
        {/if}
        {#if i === 0 || (i + 1) % 5 === 0}<text x={x + bw / 2} y={CH - 8} text-anchor="middle" class="tick">{i + 1}</text>{/if}
      {/each}
      <text x={L - 4} y={T - 5} text-anchor="end" class="tick">topics</text>
      <text x={L - 4} y={CH - 8} text-anchor="end" class="axis">day</text>
    </svg>
    <table class="beliefs">
      <thead><tr><th>Topic</th><th>Robin really watches</th><th>App's estimate</th><th>Posts shown so far</th></tr></thead>
      <tbody>
        {#each TOPICS as tp, t}
          <tr class={{ gone: today.slots[t] === 0 }}>
            <td><i class="sw" style="background: {COLORS[t]}"></i><span class="emoji">{tp.emoji}</span> {tp.name}{liked.includes(t) ? ' ♥' : ''}</td>
            <td class="mono">{pct(INTERESTS[t])}</td>
            <td class="mono">{pct(today.estimate[t])}</td>
            <td class="mono">{today.shown[t]}{today.slots[t] === 0 ? ' · none today' : ''}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <div class="side">
    <div class="card panel">
      <p class="eyebrow">Day {upTo} of {DAYS}</p>
      <div class="stats">
        <div><b class="mono">{today.minutes.toFixed(0)} min</b><span>watched today</span></div>
        <div><b class="mono">{today.topics} / {TOPICS.length}</b><span>topics today</span></div>
        <div><b class={['mono', { ok: today.covered === liked.length }]}>{today.covered} / {liked.length}</b><span>Robin's interests (♥) shown</span></div>
      </div>
      {#if control}
        <label class="explore">
          <span>Explore: <b class="mono">{explore}%</b> of slots for the least-shown topics</span>
          <input class="explore-range" type="range" min="0" max="50" step="10" value={explore} oninput={(e) => ((explore = Number(e.currentTarget.value)), changed())} />
        </label>
        <p class="lab">Follow topics (each gets at least one slot a day)</p>
        <div class="follows">
          {#each TOPICS as tp, t}
            <button class={['follow', { on: follow.includes(t) }]} data-topic={t} aria-pressed={follow.includes(t)} onclick={() => toggleFollow(t)}>
              <span class="emoji">{tp.emoji}</span>{tp.name}<span class="tick">{follow.includes(t) ? '✓' : '+'}</span>
            </button>
          {/each}
        </div>
        <p class="total mono">20-day watch time: {total.toFixed(0)} min</p>
      {:else}
        <div class="buttons">
          <Button class="next-day" onclick={nextDay} disabled={upTo >= DAYS}>Next day <Icon name="next" size={18} /></Button>
          <Button class="play-all" variant="secondary" onclick={playAll} disabled={upTo >= DAYS}><Icon name="play" size={18} /> Play to day {DAYS}</Button>
          <Button class="restart" variant="ghost" onclick={restart} disabled={upTo === 1}><Icon name="retry" size={18} /> Start over</Button>
        </div>
      {/if}
    </div>
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p>{message.text}</p>
    </div>
  </div>
</div>

<style>
  .feed-loop {
    display: grid;
    grid-template-columns: 588px minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .chart-card {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .eyebrow {
    margin: 0;
  }
  svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .gridline {
    stroke: var(--line);
  }
  .tick,
  .count {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .count {
    font-weight: 700;
    fill: var(--ink);
  }
  .axis {
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .seg {
    stroke: var(--surface);
    stroke-width: 1;
  }
  .seg-emoji {
    font-size: 12px;
  }
  .future {
    fill: none;
    stroke: var(--line);
    stroke-dasharray: 3 3;
  }
  .beliefs {
    border-collapse: collapse;
    font-size: var(--fs-tiny);
    width: 100%;
  }
  .beliefs th {
    text-align: left;
    font-weight: 600;
    color: var(--ink-soft);
    padding: 2px 6px;
    border-bottom: 2px solid var(--edge-soft);
  }
  .beliefs td {
    padding: 1px 6px;
  }
  .beliefs tr.gone td {
    color: var(--ink-soft);
  }
  .sw {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    margin-right: 4px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .stats div {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 6px 4px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .stats b {
    font-size: var(--fs-body);
  }
  .stats b.ok {
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .stats b.ok {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .stats span {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .explore {
    display: grid;
    font-size: var(--fs-small);
  }
  .explore-range {
    /* A 44 px tall hit area that only takes 32 px of layout. */
    width: 100%;
    height: 44px;
    margin: -6px 0;
    accent-color: var(--primary);
  }
  .lab {
    margin: 0;
    font-size: var(--fs-small);
  }
  .follows {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .follow {
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    cursor: pointer;
    font-size: var(--fs-small);
  }
  .follow .tick {
    margin-left: auto;
    font-weight: 700;
    color: var(--ink-soft);
  }
  .follow.on {
    background: var(--primary-soft);
    border-color: var(--primary);
  }
  .total {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .say {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .say p {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.4;
  }

  /* iPad held upright: the feed above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .feed-loop {
      grid-template-columns: minmax(0, 1fr);
    }
    .feed-loop > :first-child {
      justify-self: center;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .follows {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
