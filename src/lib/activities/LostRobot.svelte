<!--
  Lost Robot (Lab 11): localisation. A warehouse robot has the map but doesn't know
  where it is. The student takes readings (walls up / right / down / left) and moves it,
  and watches the robot's belief, a probability for every square, narrow down. The
  sensor is noisy: a reading can be wrong, so wrong squares fade instead of vanishing.
  "Suggest a move" picks the move expected to teach the robot most, so nobody gets stuck.
  Only the simulator knows the robot's real square (shown with a dashed ring).

  Goal: in every round, the robot's best guess is right and at least 90% likely.

  props: {
    rounds?: [{ start: [x, y], reliability: number, seed?: number }],   // default: 95% then 85% reliable
    map?: string[]                                       // '#' shelf/wall, '.' floor
  }
  metrics: { rounds, readings, moves, wrongReadings, tips }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { DIRS, bestMove, distinguishable, doMove, doSense, located, parseMap, plausible, startLocaliser, top, type Dir, type Localiser } from '$lib/sims/localise';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Round = { start: [number, number]; reliability: number; seed?: number };

  let { props, tier, color, avatarColor, oncomplete }: ActivityProps = $props();

  const WAREHOUSE = ['###########', '#.....#...#', '#.##.##.#.#', '#....#..#.#', '##.#...##.#', '#..#.#....#', '###########'];
  // svelte-ignore state_referenced_locally
  const custom = Array.isArray(props.map) ? parseMap(props.map) : null;
  const world = custom && distinguishable(custom) ? custom : parseMap(WAREHOUSE);
  // svelte-ignore state_referenced_locally
  const authored: Round[] = Array.isArray(props.rounds) ? props.rounds : [];
  // Seeds chosen so the first round's readings are clean and the second shows some noise.
  const DEFAULT_ROUNDS: Round[] = [
    { start: [9, 3], reliability: 0.95, seed: 28 },
    { start: [3, 1], reliability: 0.85, seed: 128 },
  ];
  const rounds: Round[] = (authored.length ? authored : DEFAULT_ROUNDS).filter((r) => world.open[r.start[1]]?.[r.start[0]]);
  if (!rounds.length) rounds.push({ start: [9, 3], reliability: 0.95 });

  const ARROW: Record<Dir, string> = { up: '↑', right: '→', down: '↓', left: '←' };
  const WORD: Record<Dir, string> = { up: 'up', right: 'right', down: 'down', left: 'left' };

  let ri = $state(0);
  let s = $state.raw<Localiser>(start(0));
  let tip = $state<Dir | null>(null);
  let message = $state({ mood: 'talk', text: 'The robot has the map, but it has no idea where it is. Every square starts equally likely. Take a reading!' });
  let finished = $state(false);
  let readings = 0;
  let moves = 0;
  let wrong = 0;
  let tips = 0;

  function start(i: number) {
    const r = rounds[i];
    return startLocaliser(world, { x: r.start[0], y: r.start[1] }, r.reliability);
  }

  const best = $derived(top(s.belief));
  const found = $derived(located(s));
  const fooled = $derived(best.p >= 0.9 && !found);
  const candidates = $derived(plausible(s.belief, 0.02));
  const pct = (p: number) => (p >= 0.995 ? '100' : p >= 0.1 ? Math.round(p * 100).toString() : (p * 100).toFixed(1));

  function sense() {
    if (found) return;
    s = doSense(s, rounds[ri].seed ?? ri + 1);
    readings += 1;
    if (s.last?.wrong.length) wrong += 1;
    tip = null;
    sfx.pop();
    const r = s.last!.reading;
    const walls = DIRS.filter((d) => r[d]).map((d) => WORD[d]);
    const read = walls.length ? `walls ${walls.join(', ')}` : 'no walls at all';
    if (located(s)) return win();
    if (best.p >= 0.9) {
      sfx.soft();
      message = { mood: 'oops', text: `The robot is ${pct(best.p)}% sure, but it's wrong! A noisy reading fooled it. Keep moving and reading: the truth wins out.` };
      return;
    }
    const n = plausible(s.belief, 0.02);
    message = {
      mood: 'think',
      text: n > 1 ? `It read ${read}. ${n} squares still fit that well enough. Move, then read again to tell them apart.` : `It read ${read}. Nearly certain now: ${pct(best.p)}%.`,
    };
  }

  function go(d: Dir) {
    if (found) return;
    s = doMove(s, d);
    moves += 1;
    tip = null;
    sfx.pop();
    message = { mood: 'talk', text: `Moved ${WORD[d]}. Every square's chance moved with it. Moving alone teaches the robot nothing new, so take a reading.` };
  }

  function suggest() {
    tip = bestMove(s.belief, world);
    tips += 1;
    sfx.pop();
    message = { mood: 'think', text: `Try ${WORD[tip]}: from the likely squares, that move leads to places that look different from each other.` };
  }

  function win() {
    sfx.chime();
    const last = ri === rounds.length - 1;
    message = {
      mood: 'cheer',
      text: `Found! The robot is ${pct(top(s.belief).p)}% sure, and it's right, after ${s.readings} readings and ${s.moves} moves.${s.noisy ? ` ${s.noisy} of the readings had a mistake, and it still got there.` : ''}${last ? '' : ' Next: a dustier sensor.'}`,
    };
    if (last) {
      if (!finished) sfx.fanfare();
      finished = true;
      oncomplete({ rounds: rounds.length, readings, moves, wrongReadings: wrong, tips });
    }
  }

  function nextRound() {
    ri += 1;
    s = start(ri);
    tip = null;
    sfx.pop();
    message = { mood: 'talk', text: `New round. This sensor is only ${Math.round(rounds[ri].reliability * 100)}% reliable per direction, so readings will be wrong more often.` };
  }

  const cells = $derived(
    s.belief.flatMap((row, y) => row.map((p, x) => ({ x, y, p, open: world.open[y][x], real: s.pos.x === x && s.pos.y === y, guess: best.cell.x === x && best.cell.y === y }))),
  );
</script>

<div class="lost" style="--c: {color}; --cols: {world.width}" data-round={ri} data-located={found ? 'true' : 'false'} data-finished={finished ? 'true' : 'false'}>
  <div class="card map-card">
    <p class="eyebrow">The robot's belief: chance it is on each square</p>
    <Fit>
      <div class="map-wrap">
        <div class="cols mono" aria-hidden="true">
          {#each Array.from({ length: world.width }, (_, i) => i) as x}<span>{x}</span>{/each}
        </div>
        <div class="rows mono" aria-hidden="true">
          {#each Array.from({ length: world.height }, (_, i) => i) as y}<span>{y}</span>{/each}
        </div>
        <div class="map" role="img" aria-label="Warehouse map. The robot's best guess is square {best.cell.x}, {best.cell.y} at {pct(best.p)} percent; {candidates} squares are still plausible.">
          {#each cells as c}
            {#if !c.open}
              <div class="cell shelf"></div>
            {:else}
              <div class={['cell', { guess: c.guess && best.p > 0.2, real: c.real }]} style="--p: {Math.sqrt(c.p)}">
                {#if c.p >= 0.02}<span class="p mono">{pct(c.p)}</span>{/if}
                {#if c.real}<span class="bot emoji" aria-hidden="true">🤖</span>{/if}
              </div>
            {/if}
          {/each}
        </div>
      </div>
    </Fit>
    <div class="legend">
      <span><i class="sw lo"></i><i class="sw hi"></i> less → more likely (%)</span>
      <span><i class="sw ring"></i> robot's best guess</span>
      <span><i class="sw real"></i> real square (only the simulator knows)</span>
    </div>
  </div>

  <div class="side">
    <div class="card panel">
      <p class="eyebrow">Round {ri + 1} of {rounds.length} · sensor {Math.round(s.reliability * 100)}% reliable</p>
      <div class="controls">
        <Button class="sense-btn" variant="primary" onclick={sense} disabled={found}>📡 Take a reading</Button>
        <div class="pad" role="group" aria-label="Move the robot">
          {#each DIRS as d}
            <button class={['move', d, { tip: tip === d }]} data-dir={d} aria-label="Move {WORD[d]}" disabled={found} onclick={() => go(d)}>{ARROW[d]}</button>
          {/each}
          <span class="pad-mid emoji" aria-hidden="true">🤖</span>
        </div>
      </div>
      <div class="reading">
        <span class="lab">Last reading</span>
        {#if s.last}
          <span class="dirs mono">
            {#each DIRS as d}
              <span class={['rd', { wall: s.last.reading[d] }]}>{ARROW[d]} {s.last.reading[d] ? 'wall' : 'open'}</span>
            {/each}
          </span>
          <span class={['truth', { bad: s.last.wrong.length }]}>
            Simulator: {s.last.wrong.length ? `${s.last.wrong.length} direction${s.last.wrong.length > 1 ? 's' : ''} wrong` : 'all correct'}
          </span>
        {:else}
          <span class="none">{s.readings ? 'none since the last move' : 'none yet'}</span>
        {/if}
      </div>
      <div class="stats">
        <div><b class="mono">{pct(best.p)}%</b><span>best guess ({best.cell.x}, {best.cell.y})</span></div>
        <div><b class="mono">{candidates}</b><span>squares above 2%</span></div>
        <div><b class="mono">{s.readings} · {s.moves}</b><span>readings · moves</span></div>
      </div>
      <div class="row">
        <Button class="tip-btn" variant="ghost" onclick={suggest} disabled={found || !s.readings}>💡 Suggest a move</Button>
        {#if found && ri < rounds.length - 1}
          <Button class="next-round" variant="sun" onclick={nextRound}>Next round →</Button>
        {/if}
        {#if finished}<span class="chip done">✓ Robot found</span>{/if}
      </div>
    </div>
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={fooled ? 'oops' : message.mood} color={avatarColor} upgraded={tier === 2} />
      <p>{message.text}</p>
    </div>
  </div>
</div>

<style>
  .lost {
    --cell: 50px;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .map-card {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .eyebrow {
    margin: 0;
  }
  .map-wrap {
    display: grid;
    grid-template-columns: 18px auto;
    grid-template-rows: 18px auto;
  }
  .cols {
    grid-column: 2;
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--cell));
    font-size: 11px;
    color: var(--ink-faint);
    text-align: center;
  }
  .rows {
    grid-row: 2;
    display: grid;
    grid-auto-rows: var(--cell);
    font-size: 11px;
    color: var(--ink-faint);
    align-items: center;
  }
  .map {
    grid-row: 2;
    grid-column: 2;
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--cell));
    grid-auto-rows: var(--cell);
    border-radius: var(--radius-sm);
    overflow: hidden;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .cell {
    position: relative;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--c) calc(var(--p) * 85%), var(--surface));
    border: 1px solid color-mix(in srgb, var(--line) 70%, transparent);
    transition: background var(--dur) ease;
  }
  .cell.shelf {
    background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--ink) 55%, var(--surface)) 0 6px, color-mix(in srgb, var(--ink) 45%, var(--surface)) 6px 12px);
  }
  .cell.guess {
    box-shadow: inset 0 0 0 3px var(--primary);
  }
  .cell.real::after {
    content: '';
    position: absolute;
    inset: 4px;
    border: 2px dashed var(--ink);
    border-radius: 8px;
    pointer-events: none;
  }
  .p {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--ink);
    position: absolute;
    top: 1px;
    left: 3px;
  }
  .bot {
    font-size: 18px;
    margin-top: 14px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 14px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .legend span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .sw {
    display: inline-block;
    width: 14px;
    height: 14px;
    border-radius: 3px;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .sw.lo {
    background: color-mix(in srgb, var(--c) 10%, var(--surface));
  }
  .sw.hi {
    background: color-mix(in srgb, var(--c) 85%, var(--surface));
  }
  .sw.ring {
    box-shadow: inset 0 0 0 3px var(--primary);
  }
  .sw.real {
    border: 2px dashed var(--ink);
    border-radius: 4px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .pad {
    display: grid;
    grid-template-columns: repeat(3, 46px);
    grid-template-rows: repeat(3, 46px);
    gap: 3px;
  }
  .move {
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    font-size: 22px;
    font-weight: 700;
    cursor: pointer;
  }
  .move:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .move.up {
    grid-area: 1 / 2;
  }
  .move.left {
    grid-area: 2 / 1;
  }
  .move.right {
    grid-area: 2 / 3;
  }
  .move.down {
    grid-area: 3 / 2;
  }
  .pad-mid {
    grid-area: 2 / 2;
    display: grid;
    place-items: center;
    font-size: 22px;
  }
  .move.tip {
    background: var(--sun-soft);
    border-color: var(--sun-deep);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--sun) 60%, transparent);
  }
  .reading {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    font-size: var(--fs-small);
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .reading .lab {
    font-weight: 700;
  }
  .dirs {
    display: inline-flex;
    gap: 8px;
    font-size: var(--fs-tiny);
  }
  .rd.wall {
    font-weight: 700;
  }
  .truth,
  .none {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .truth.bad {
    color: var(--ink);
    background: var(--rose-soft);
    border-radius: var(--radius-pill);
    padding: 0 8px;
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
  .stats span {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .done {
    background: var(--mint-soft);
    color: var(--mint-ink);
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

  /* iPad held upright: the map above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .lost {
      grid-template-columns: minmax(0, 1fr);
    }
    .lost > :first-child {
      justify-self: center;
    }
  }

  /* A 1024 px window or a large iPad held upright: slightly smaller squares, so the
     controls beside the map still fit. */
  @media (max-width: 1100px) {
    .lost {
      --cell: 46px;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .pad {
      grid-template-columns: repeat(3, 44px);
      grid-template-rows: repeat(3, 44px);
      margin-inline: auto;
    }
    .controls {
      flex-wrap: wrap;
    }
  }
</style>
