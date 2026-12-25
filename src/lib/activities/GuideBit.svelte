<!--
  Guide Bit through a maze. Tap arrow blocks to build a program, then press Run: Bit
  follows the blocks one at a time. Bumping a wall stops Bit with a kind "oops" and
  highlights the block that bumped. Tap a block to take it out; new blocks then go in
  its place. A level can start with a buggy program for the child to fix.

  props: {
    levels: [{ grid: string[], program?: ('up' | 'down' | 'left' | 'right')[] }],
    maxBlocks?: number   // default 12
  }
    grid rows: '#' wall · '.' floor · 'B' Bit · 'G' the star (see $lib/sims/grid)
    program: a preset (buggy) program to fix
  metrics: { levels, bumps, bugsFixed, blocks }
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { add as step, DIRS, parseGrid, runProgram, samePos, type Dir, type Pos } from '$lib/sims/grid';
  import { sfx } from '$lib/sound';
  import Arrow from './parts/Arrow.svelte';
  import { runner } from './parts/motion';
  import type { ActivityProps } from './types';

  type Level = { grid: string[]; program?: string[] };
  type Status = 'edit' | 'running' | 'goal' | 'bump' | 'short';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const authored: Level[] = Array.isArray(props.levels) ? props.levels : [];
  const levels: Level[] = authored.length ? authored : [{ grid: ['#####', '#B.G#', '#####'] }];
  // svelte-ignore state_referenced_locally
  const maxBlocks: number = props.maxBlocks ?? 12;
  const isDir = (d: unknown): d is Dir => DIRS.includes(d as Dir);
  const PALETTE: Dir[] = ['left', 'up', 'down', 'right'];
  const NAMES: Record<Dir, string> = { up: 'Up', down: 'Down', left: 'Left', right: 'Right' };

  let li = $state(0);
  const grid = $derived(parseGrid(levels[li].grid));
  const cell = $derived(Math.min(64, Math.floor(460 / grid.width), Math.floor(400 / grid.height)));

  let program = $state<Dir[]>([]);
  let cursor = $state(0);
  let bitPos = $state<Pos>({ x: 0, y: 0 });
  let stepAt = $state(-1);
  let badAt = $state(-1);
  let bumpCell = $state<Pos | null>(null);
  let trail = $state<Pos[]>([]);
  let status = $state<Status>('edit');
  let message = $state({ mood: 'talk', text: '' });
  let hadPreset = false;
  let bumps = 0;
  let bugsFixed = 0;
  let blocks = 0;
  let finished = $state(false);

  const runs = runner();
  onDestroy(() => runs.stop());

  const running = $derived(status === 'running');
  const locked = $derived(running || status === 'goal');

  function load(i: number) {
    runs.stop();
    li = i;
    const preset = (levels[i].program ?? []).filter(isDir);
    hadPreset = preset.length > 0;
    program = [...preset];
    cursor = program.length;
    reset();
    status = 'edit';
    message = hadPreset
      ? { mood: 'think', text: 'Here are my steps. Press Run to test them!' }
      : { mood: 'talk', text: i === 0 ? 'Tap the arrows to plan my path to the star.' : 'A new maze! Plan my path to the star.' };
  }

  function reset() {
    bitPos = parseGrid(levels[li].grid).start;
    stepAt = -1;
    badAt = -1;
    bumpCell = null;
    trail = [];
  }

  function edited() {
    runs.stop();
    if (status !== 'edit') status = 'edit';
    reset();
  }

  function addBlock(d: Dir) {
    if (locked) return;
    if (program.length >= maxBlocks) {
      sfx.soft();
      message = { mood: 'think', text: `I can hold ${maxBlocks} blocks. Try pressing Run!` };
      return;
    }
    program.splice(cursor, 0, d);
    cursor += 1;
    edited();
    sfx.pop();
    message = { mood: 'talk', text: `${NAMES[d]}! That's block ${cursor}.` };
  }

  function removeBlock(i: number) {
    if (locked) return;
    program.splice(i, 1);
    cursor = i;
    edited();
    sfx.pop();
    message = { mood: 'talk', text: program.length ? 'Block taken out. New arrows go in its place.' : 'No blocks yet. Tap an arrow!' };
  }

  function clearAll() {
    if (running) return;
    if (status === 'goal') return;
    program = [];
    cursor = 0;
    edited();
    sfx.pop();
    message = { mood: 'talk', text: 'All clear! Tap the arrows to plan my path.' };
  }

  function moveCursorToEnd() {
    if (locked) return;
    cursor = program.length;
    sfx.pop();
  }

  async function run() {
    if (locked || program.length === 0) return;
    const r = runs.start();
    const result = runProgram(grid, program);
    status = 'running';
    cursor = program.length;
    reset();
    trail = [grid.start];
    message = { mood: 'talk', text: 'Here I go!' };
    for (let i = 0; i < result.path.length - 1; i++) {
      stepAt = i;
      if (!(await r.wait(340))) return;
      bitPos = result.path[i + 1];
      trail = [...trail, bitPos];
      sfx.pop();
    }
    if (result.status === 'bump') {
      stepAt = result.stoppedAt;
      if (!(await r.wait(340))) return;
      bumps += 1;
      badAt = result.stoppedAt;
      bumpCell = step(bitPos, program[result.stoppedAt]);
      status = 'bump';
      sfx.soft();
      message = { mood: 'oops', text: `Oops! Block ${result.stoppedAt + 1} bumps me into a wall. Tap it to take it out.` };
      return;
    }
    if (!(await r.wait(260))) return;
    stepAt = -1;
    if (result.status === 'short') {
      status = 'short';
      sfx.soft();
      message = { mood: 'think', text: 'I ran out of steps before the star. Add more arrows!' };
      return;
    }
    status = 'goal';
    blocks += program.length;
    if (hadPreset) bugsFixed += 1;
    const last = li === levels.length - 1;
    if (last && !finished) {
      finished = true;
      sfx.fanfare();
      message = { mood: 'cheer', text: 'I reached the star! Every maze is done. Your steps were exact!' };
      oncomplete({ levels: levels.length, bumps, bugsFixed, blocks });
    } else {
      sfx.chime();
      message = { mood: 'cheer', text: hadPreset ? 'You fixed the bug! I reached the star.' : 'I reached the star! Your program worked.' };
    }
  }

  const onTrail = (x: number, y: number) => trail.some((p) => p.x === x && p.y === y);
  const bitMood = $derived(status === 'bump' ? 'oops' : status === 'goal' ? 'cheer' : status === 'short' ? 'think' : running ? 'talk' : 'idle');

  load(0);
</script>

<div class="guide-bit tier-{tier}" data-status={status} data-level={li}>
  <div class="maze-card card">
    <p class="eyebrow">Maze {li + 1} of {levels.length}</p>
    <Fit>
      <div class="maze" style="--cols: {grid.width}; --cell: {cell}px" role="img" aria-label="A maze. Bit is at row {bitPos.y + 1}, column {bitPos.x + 1}.">
        {#each grid.tiles as row, y}
          {#each row as t, x}
            <div class={['tile', t, { trail: t !== 'wall' && onTrail(x, y), bump: samePos(bumpCell, { x, y }) }]}>
              {#if t === 'goal'}<span class="emoji star">⭐</span>{/if}
            </div>
          {/each}
        {/each}
        <div class="walker" style="transform: translate({bitPos.x * cell}px, {bitPos.y * cell}px)">
          <div class={['walker-inner', { bonk: status === 'bump' }]}>
            <Bit size={Math.round(cell * 0.72)} mood={bitMood} color={avatarColor} upgraded={tier === 2} label="Bit" />
          </div>
        </div>
      </div>
    </Fit>
  </div>

  <div class="side">
    <div>
      <p class="eyebrow">Arrow blocks</p>
      <div class="palette" role="group" aria-label="Arrow blocks">
        {#each PALETTE as d}
          <button class="block add" data-move={d} onclick={() => addBlock(d)} disabled={locked} aria-label="Add {NAMES[d]}">
            <Arrow dir={d} />
          </button>
        {/each}
      </div>
    </div>

    <div>
      <p class="eyebrow">Bit's program · tap a block to take it out</p>
      <div class="strip" role="group" aria-label="Bit's program">
        {#each program as d, i}
          {#if i === cursor && cursor < program.length}<span class="caret" aria-hidden="true"></span>{/if}
          <button
            class={['block', 'prog', { now: stepAt === i, bad: badAt === i }]}
            data-index={i}
            onclick={() => removeBlock(i)}
            disabled={locked}
            aria-label="Block {i + 1}: {NAMES[d]}{badAt === i ? ', this one bumps' : ''}. Tap to take it out"
          >
            <span class="num">{i + 1}</span>
            <Arrow dir={d} size={30} />
            {#if badAt === i}<span class="bad-mark" aria-hidden="true">✗</span>{/if}
          </button>
        {/each}
        {#if program.length < maxBlocks}
          <button class={['slot', { here: cursor >= program.length }]} onclick={moveCursorToEnd} disabled={locked} aria-label="Add new blocks at the end">
            {#if program.length === 0}<span class="slot-hint">?</span>{/if}
          </button>
        {/if}
      </div>
    </div>

    <div class="controls">
      <Button class="run-btn" variant="success" size="lg" onclick={run} disabled={locked || program.length === 0}>
        <Icon name="play" /> Run
      </Button>
      <Button class="clear-btn" variant="secondary" onclick={clearAll} disabled={locked}>
        <Icon name="retry" /> Clear
      </Button>
      {#if status === 'goal' && li < levels.length - 1}
        <Button class="next-level" variant="sun" onclick={() => load(li + 1)}>Next maze <Icon name="next" /></Button>
      {/if}
      {#if finished}<span class="all-done chip">✓ All mazes done</span>{/if}
    </div>

    <div class="say" aria-live="polite">
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>
</div>

<style>
  .guide-bit {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 22px;
    align-items: start;
  }
  .maze-card {
    padding: 14px 18px 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
  }
  .eyebrow {
    margin: 0 0 6px;
  }
  .maze {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--cell));
    grid-auto-rows: var(--cell);
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--surface-2);
  }
  .tile {
    position: relative;
    display: grid;
    place-items: center;
  }
  .tile.wall {
    margin: 3px;
    border-radius: 12px;
    background: color-mix(in srgb, var(--accent) 55%, var(--surface-2));
    box-shadow: inset 0 -5px 0 color-mix(in srgb, var(--accent) 70%, black);
  }
  .tile.trail::after {
    content: '';
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--primary) 45%, transparent);
  }
  .tile.bump {
    background: var(--rose);
    animation: wiggle 0.45s ease;
  }
  .star {
    position: absolute;
    font-size: calc(var(--cell) * 0.62);
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .walker {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--cell);
    height: var(--cell);
    display: grid;
    place-items: center;
    pointer-events: none;
    transition: transform 300ms var(--ease-out);
  }
  .walker-inner.bonk {
    animation: wiggle 0.45s ease;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
  .palette {
    display: flex;
    gap: 12px;
  }
  .block {
    position: relative;
    display: grid;
    place-items: center;
    width: 72px;
    height: 72px;
    border: 3px solid color-mix(in srgb, var(--accent) 60%, var(--line));
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--accent) 16%, var(--surface));
    color: var(--ink);
    cursor: pointer;
    box-shadow: 0 4px 0 color-mix(in srgb, var(--accent) 45%, var(--line));
    transition:
      transform var(--dur-fast) var(--ease-spring),
      box-shadow var(--dur-fast);
  }
  .block:hover:not(:disabled) {
    transform: translateY(-2px);
  }
  .block:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 color-mix(in srgb, var(--accent) 45%, var(--line));
  }
  .block:disabled {
    cursor: default;
    opacity: 0.75;
  }
  .strip {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-height: 92px;
    padding: 10px;
    border: 3px dashed var(--ink-faint);
    border-radius: var(--radius);
    background: var(--surface);
  }
  .prog {
    width: 64px;
    height: 64px;
    background: color-mix(in srgb, var(--accent) 30%, var(--surface));
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .prog.now {
    outline: 4px solid var(--sun);
    outline-offset: 2px;
  }
  .prog.bad {
    border-color: var(--rose);
    background: var(--rose-soft);
    animation: wiggle 0.45s ease;
  }
  .num {
    position: absolute;
    top: 2px;
    left: 6px;
    font-family: var(--font-heading);
    font-size: var(--fs-tiny);
    font-weight: 600;
    color: var(--ink-soft);
  }
  .bad-mark {
    position: absolute;
    top: -10px;
    right: -10px;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--rose);
    color: var(--surface);
    font-weight: 700;
    font-size: var(--fs-tiny);
  }
  .caret {
    width: 6px;
    height: 64px;
    border-radius: 3px;
    background: var(--primary);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .slot {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border: 3px dashed var(--ink-faint);
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--ink-faint);
    cursor: pointer;
  }
  .slot.here {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .slot-hint {
    font-family: var(--font-display);
    font-size: var(--fs-h3);
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
  }
  .all-done {
    background: var(--mint-soft);
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .all-done {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .say {
    padding: 12px 18px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--pop-sm);
    min-height: 56px;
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

  /* iPad held upright: the maze above the instructions. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .guide-bit {
      grid-template-columns: minmax(0, 1fr);
    }
    .guide-bit > :first-child {
      justify-self: center;
    }
  }
</style>
