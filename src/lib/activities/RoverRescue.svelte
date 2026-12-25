<!--
  Rover Rescue: give a rover sense → think → act rules to cross a crater field. Each
  tick the rover senses the square ahead (clear, rock or flag), looks up the child's
  rule for it, and acts (go, turn left, turn right or stop). A light shows which part of
  the loop is happening. Bumping a rock, stopping early or going round in circles gives
  a kind hint; the child changes a rule and runs again. After a try, "Need a tip?"
  makes a working choice glow, so no one gets stuck.

  props: {
    levels: [{
      grid: string[],                    // '#' crater edge · 'o' rock · '.' ground · 'G' flag · '>' '<' '^' 'v' rover
      rules?: { clear?, rock?, flag? },  // starting choices: 'forward' | 'left' | 'right' | 'stop'
      edit?: ('clear' | 'rock' | 'flag')[]   // rules the child can change (default ['rock'])
    }]
  }
  metrics: { levels, runs, bumps, loops }
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import {
    ACTIONS,
    add,
    DEFAULT_RULES,
    parseGrid,
    runRover,
    samePos,
    SENSES,
    workingRules,
    type Action,
    type Dir,
    type Pos,
    type Rules,
    type Sense,
  } from '$lib/sims/grid';
  import { sfx } from '$lib/sound';
  import { runner } from './parts/motion';
  import type { ActivityProps } from './types';

  type Level = { grid: string[]; rules?: Partial<Rules>; edit?: Sense[] };
  type Status = 'edit' | 'running' | 'goal' | 'bump' | 'stopped' | 'loop' | 'halted';
  type Phase = 'sense' | 'think' | 'act' | null;

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const authored: Level[] = Array.isArray(props.levels) ? props.levels : [];
  const levels: Level[] = authored.length ? authored : [{ grid: ['#######', '#>...o#', '####G##', '#######'] }];

  const CHOICES: Record<Sense, Action[]> = { clear: ACTIONS, rock: ACTIONS, flag: ['forward', 'stop'] };
  const SENSE_LABEL: Record<Sense, { emoji: string; text: string; when: string; name: string }> = {
    clear: { emoji: '🟩', text: 'Path is clear', when: 'the path is clear', name: 'a clear path' },
    rock: { emoji: '🪨', text: 'Rock ahead', when: 'a rock is ahead', name: 'rocks' },
    flag: { emoji: '🚩', text: 'Flag ahead', when: 'the flag is ahead', name: 'the flag' },
  };
  const ACTION_LABEL: Record<Action, string> = { forward: 'Go', left: 'Turn left', right: 'Turn right', stop: 'Stop' };
  const ACTING: Record<Action, string> = { forward: 'Driving forward', left: 'Turning left', right: 'Turning right', stop: 'Stopping' };
  const ANGLE: Record<Dir, number> = { right: 0, down: 90, left: 180, up: -90 };

  let li = $state(0);
  const level = $derived(levels[li]);
  const grid = $derived(parseGrid(level.grid));
  const editable = $derived((level.edit ?? ['rock']).filter((s) => SENSES.includes(s)));
  const cell = $derived(Math.min(64, Math.floor(470 / grid.width), Math.floor(390 / grid.height)));

  let rules = $state<Rules>({ ...DEFAULT_RULES });
  let pos = $state<Pos>({ x: 0, y: 0 });
  let angle = $state(0);
  let status = $state<Status>('edit');
  let phase = $state<Phase>(null);
  let sensed = $state<Sense | null>(null);
  let action = $state<Action | null>(null);
  let senseCell = $state<Pos | null>(null);
  let bumpCell = $state<Pos | null>(null);
  let tried = $state(false);
  let tip = $state<Rules | null>(null);
  let message = $state({ mood: 'talk', text: '' });
  let finished = $state(false);
  let runs = 0;
  let bumps = 0;
  let loops = 0;

  const timer = runner();
  onDestroy(() => timer.stop());

  const running = $derived(status === 'running');
  const locked = $derived(running || status === 'goal');

  function load(i: number) {
    timer.stop();
    li = i;
    const lv = levels[i];
    rules = { ...DEFAULT_RULES, ...(lv.rules ?? {}) };
    tried = false;
    tip = null;
    reset();
    status = 'edit';
    const which = (lv.edit ?? ['rock']).map((s) => SENSE_LABEL[s]?.name).filter(Boolean);
    message = { mood: 'talk', text: `Pick my rule${which.length > 1 ? 's' : ''} for ${which.join(' and ')}. Then press Run!` };
  }

  function reset() {
    const g = parseGrid(levels[li].grid);
    pos = g.start;
    // Face the start direction by the shortest turn, so the rover doesn't spin round.
    const base = ANGLE[g.face];
    angle = base + 360 * Math.round((angle - base) / 360);
    phase = null;
    sensed = null;
    action = null;
    senseCell = null;
    bumpCell = null;
  }

  function choose(s: Sense, a: Action) {
    if (locked) return;
    timer.stop();
    rules = { ...rules, [s]: a };
    status = 'edit';
    reset();
    sfx.pop();
    message = { mood: 'talk', text: `New rule: if ${SENSE_LABEL[s].when}, then ${ACTION_LABEL[a].toLowerCase()}.` };
  }

  function showTip() {
    if (locked) return;
    const options = workingRules(grid, rules, editable, CHOICES);
    if (!options.length) {
      message = { mood: 'think', text: 'Hmm, try changing one rule at a time.' };
      return;
    }
    // The working set that changes the fewest of the child's rules (then the shortest drive).
    const cost = (r: Rules) => editable.filter((s) => r[s] !== rules[s]).length * 1000 + runRover(grid, r).ticks.length;
    tip = options.reduce((best, r) => (cost(r) < cost(best) ? r : best));
    sfx.pop();
    message = { mood: 'think', text: 'Tip: try the glowing rule buttons!' };
  }

  function halt() {
    if (!running) return;
    timer.stop();
    status = 'halted';
    phase = null;
    message = { mood: 'think', text: 'Stopped! Change a rule, then press Run again.' };
  }

  async function run() {
    if (locked) return;
    const r = timer.start();
    const result = runRover(grid, rules);
    runs += 1;
    reset();
    status = 'running';
    message = { mood: 'talk', text: 'Sense, think, act. Here I go!' };
    for (const t of result.ticks) {
      phase = 'sense';
      sensed = t.sense;
      action = null;
      senseCell = add(t.pos, t.face);
      if (!(await r.wait(200))) return;
      phase = 'think';
      action = t.action;
      if (!(await r.wait(200))) return;
      phase = 'act';
      if (t.outcome === 'move' || t.outcome === 'goal') {
        pos = t.next.pos;
        sfx.pop();
      } else if (t.outcome === 'turn') {
        angle += t.action === 'left' ? -90 : 90;
        sfx.pop();
      } else if (t.outcome === 'bump') {
        bumpCell = add(t.pos, t.face);
      }
      if (!(await r.wait(240))) return;
    }
    senseCell = null;
    phase = null;
    tried = true;
    if (result.status === 'goal') {
      status = 'goal';
      tip = null;
      const last = li === levels.length - 1;
      if (last && !finished) {
        finished = true;
        sfx.fanfare();
        message = { mood: 'cheer', text: 'I reached the flag! Your rules worked every time.' };
        oncomplete({ levels: levels.length, runs, bumps, loops });
      } else {
        sfx.chime();
        message = { mood: 'cheer', text: 'I reached the flag! Sense, think, act, over and over.' };
      }
      return;
    }
    sfx.soft();
    status = result.status;
    if (result.status === 'bump') {
      bumps += 1;
      message = { mood: 'oops', text: 'Bonk! My rule said go, but a rock was ahead. Pick a new rock rule!' };
    } else if (result.status === 'loop') {
      loops += 1;
      message = { mood: 'think', text: "I'm going round in circles! Try a different turn." };
    } else {
      const last = result.ticks.at(-1);
      message =
        last?.sense === 'flag'
          ? { mood: 'think', text: 'I stopped right next to the flag! What should I do when I see it?' }
          : { mood: 'think', text: 'I stopped, just like my rule said. But the flag is not here yet.' };
    }
  }

  const isRock = (x: number, y: number) => grid.tiles[y][x] === 'rock';

  load(0);
</script>

{#snippet actionIcon(a: Action)}
  {#if a === 'stop'}
    <span class="emoji a-emoji" aria-hidden="true">✋</span>
  {:else}
    <svg class="a-icon" width="30" height="30" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
      {#if a === 'forward'}
        <path d="M12 20V5M6 10l6-6 6 6" />
      {:else if a === 'left'}
        <path d="M17 20v-7a5 5 0 0 0-5-5H5M9 4L5 8l4 4" />
      {:else}
        <path d="M7 20v-7a5 5 0 0 1 5-5h7M15 4l4 4-4 4" />
      {/if}
    </svg>
  {/if}
{/snippet}

<div class="rover-rescue tier-{tier}" data-status={status} data-level={li}>
  <div class="field-card card">
    <p class="eyebrow">Crater field {li + 1} of {levels.length}</p>
    <Fit>
      <div class="field" style="--cols: {grid.width}; --cell: {cell}px" role="img" aria-label="A crater field with rocks and a flag. The rover is at row {pos.y + 1}, column {pos.x + 1}.">
        {#each grid.tiles as row, y}
          {#each row as t, x}
            <div class={['tile', t, { sensing: samePos(senseCell, { x, y }), bump: samePos(bumpCell, { x, y }) }]}>
              {#if t === 'rock' || (t === 'wall' && (x + y) % 3 === 0)}<span class={['emoji', isRock(x, y) ? 'rock' : 'pebble']}>🪨</span>{/if}
              {#if t === 'goal'}<span class="emoji flag">🚩</span>{/if}
            </div>
          {/each}
        {/each}
        <div class="rover" style="transform: translate({pos.x * cell}px, {pos.y * cell}px)">
          <div class={['rover-bonk', { bonk: status === 'bump' }]}>
          <svg class="rover-svg" width={cell} height={cell} viewBox="0 0 100 100" style="transform: rotate({angle}deg)" aria-hidden="true">
            <rect class="wheel" x="16" y="10" width="22" height="14" rx="5" />
            <rect class="wheel" x="58" y="10" width="22" height="14" rx="5" />
            <rect class="wheel" x="16" y="76" width="22" height="14" rx="5" />
            <rect class="wheel" x="58" y="76" width="22" height="14" rx="5" />
            <rect class="body" x="12" y="20" width="72" height="60" rx="14" />
            <rect class="panel" x="22" y="30" width="36" height="40" rx="5" />
            <path class="panel-line" d="M40 30v40M22 50h36" />
            <circle class="mast" cx="74" cy="50" r="11" />
            <circle class="lens" cx="78" cy="50" r="5" />
          </svg>
          </div>
        </div>
      </div>
    </Fit>
  </div>

  <div class="side">
    <div class="loop" aria-label="The robot loop">
      <span class={['stage', { on: phase === 'sense' }]}><span class="emoji">👀</span> Sense<small>{sensed ? SENSE_LABEL[sensed].text : '…'}</small></span>
      <span class="arrow" aria-hidden="true">→</span>
      <span class={['stage', { on: phase === 'think' }]}><span class="emoji">💻</span> Think<small>{phase === 'think' || phase === 'act' ? (action ? `Rule: ${ACTION_LABEL[action]}` : '…') : '…'}</small></span>
      <span class="arrow" aria-hidden="true">→</span>
      <span class={['stage', { on: phase === 'act' }]}><span class="emoji">⚙️</span> Act<small>{phase === 'act' && action ? ACTING[action] : '…'}</small></span>
      <span class="again emoji" aria-hidden="true">🔁</span>
    </div>

    <div class="rules" role="group" aria-label="The rover's rules">
      {#each SENSES as s}
        <div class={['rule', { fixed: !editable.includes(s) }]} data-sense={s}>
          <span class="if"><span class="emoji">{SENSE_LABEL[s].emoji}</span> If {SENSE_LABEL[s].when}</span>
          <div class="opts">
            {#if editable.includes(s)}
              {#each CHOICES[s] as a}
                <button
                  class={['opt', { on: rules[s] === a, tip: tip?.[s] === a }]}
                  data-action={a}
                  aria-pressed={rules[s] === a}
                  disabled={locked}
                  onclick={() => choose(s, a)}
                >
                  {@render actionIcon(a)}<span>{ACTION_LABEL[a]}</span>
                </button>
              {/each}
            {:else}
              <span class="opt fixed-opt">{@render actionIcon(rules[s])}<span>{ACTION_LABEL[rules[s]]}</span></span>
            {/if}
          </div>
        </div>
      {/each}
    </div>

    <div class="controls">
      {#if running}
        <Button class="stop-btn" variant="secondary" size="lg" onclick={halt}>✋ Stop</Button>
      {:else}
        <Button class="run-btn" variant="success" size="lg" onclick={run} disabled={locked}><Icon name="play" /> Run</Button>
      {/if}
      {#if tried && !locked}
        <Button class="tip-btn" variant="ghost" onclick={showTip}><Icon name="sparkle" /> Need a tip?</Button>
      {/if}
      {#if status === 'goal' && li < levels.length - 1}
        <Button class="next-level" variant="sun" onclick={() => load(li + 1)}>Next field <Icon name="next" /></Button>
      {/if}
      {#if finished}<span class="all-done chip">✓ All fields done</span>{/if}
    </div>

    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 64 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>
</div>

<style>
  .rover-rescue {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 20px;
    align-items: start;
  }
  .field-card {
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .eyebrow {
    margin: 0 0 8px;
  }
  .field {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--cell));
    grid-auto-rows: var(--cell);
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: color-mix(in srgb, var(--coral) 20%, var(--sun-soft));
  }
  .tile {
    position: relative;
    display: grid;
    place-items: center;
  }
  .tile.wall {
    background: color-mix(in srgb, var(--coral) 50%, var(--surface-2));
  }
  .tile.sensing {
    box-shadow: inset 0 0 0 4px var(--sky);
    background-color: color-mix(in srgb, var(--sky) 22%, transparent);
  }
  .tile.bump {
    background: var(--rose);
    animation: wiggle 0.45s ease;
  }
  .rock {
    font-size: calc(var(--cell) * 0.6);
  }
  .pebble {
    font-size: calc(var(--cell) * 0.32);
    opacity: 0.55;
  }
  .flag {
    font-size: calc(var(--cell) * 0.6);
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .rover {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--cell);
    height: var(--cell);
    pointer-events: none;
    transition: transform 220ms var(--ease-out);
  }
  .rover-svg {
    display: block;
    transition: transform 220ms var(--ease-out);
  }
  .rover-bonk.bonk {
    animation: wiggle 0.45s ease;
  }
  .wheel {
    fill: #5d5987;
    stroke: #1b1838;
    stroke-width: 3;
  }
  .body {
    fill: color-mix(in srgb, var(--accent) 75%, var(--surface));
    stroke: #1b1838;
    stroke-width: 3;
  }
  .panel {
    fill: #35b9f2;
    stroke: #1b1838;
    stroke-width: 2.4;
  }
  .panel-line {
    stroke: #1b1838;
    stroke-width: 2;
  }
  .mast {
    fill: #fff;
    stroke: #1b1838;
    stroke-width: 3;
  }
  .lens {
    fill: var(--ink);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }
  .loop {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .stage {
    flex: 1;
    display: grid;
    grid-template-columns: auto auto;
    justify-content: center;
    align-items: center;
    column-gap: 6px;
    padding: 6px 8px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    transition:
      background var(--dur-fast),
      border-color var(--dur-fast),
      transform var(--dur-fast) var(--ease-spring);
  }
  .stage .emoji {
    grid-row: span 2;
    font-size: 26px;
  }
  .stage small {
    font-family: var(--font-body);
    font-weight: 400;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    white-space: nowrap;
  }
  .stage.on {
    border-color: var(--sun);
    background: var(--sun-soft);
    transform: scale(1.05);
  }
  .arrow,
  .again {
    color: var(--ink-faint);
    font-weight: 700;
  }
  .rules {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .rule {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    background: var(--surface);
    box-shadow: var(--pop-sm);
  }
  .rule.fixed {
    background: transparent;
    box-shadow: none;
    border: 2px dashed var(--ink-faint);
  }
  .if {
    flex: none;
    width: 150px;
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    line-height: 1.15;
  }
  .opts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .opt {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 80px;
    min-height: 64px;
    padding: 4px 8px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--fs-tiny);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
  }
  .opt:hover:not(:disabled) {
    transform: translateY(-2px);
  }
  .opt:disabled {
    cursor: default;
  }
  .opt.on {
    border-color: var(--primary);
    background: var(--primary-soft);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 25%, transparent);
  }
  .opt.tip:not(.on) {
    border-color: var(--sun);
    box-shadow: 0 0 0 5px var(--sun-soft);
    animation: wiggle 0.6s ease 2;
  }
  .fixed-opt {
    flex-direction: row;
    gap: 8px;
    min-height: 44px;
    cursor: default;
    border-color: var(--line);
    background: var(--surface-2);
    box-shadow: none;
  }
  .fixed-opt :global(svg) {
    width: 22px;
    height: 22px;
  }
  .a-emoji {
    font-size: 26px;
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
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* iPad held upright: the crater field above the rules. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .rover-rescue {
      grid-template-columns: minmax(0, 1fr);
    }
    .rover-rescue > :first-child {
      justify-self: center;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .loop {
      gap: 4px;
    }
    .again {
      display: none;
    }
  }
</style>
