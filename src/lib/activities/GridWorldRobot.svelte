<!--
  Grid-World Robot (Lab 10): tabular Q-learning you can watch. A robot starts knowing
  nothing on a small grid (start, goal, pits, a coin). Press Play and it learns by trial
  and error; the heat map shows each square's best Q-value and arrows show its best move;
  a chart shows the total reward of every episode. The ε slider sets how often it
  explores (a random move) instead of exploiting what it knows.

  In `rewards` mode the student also edits the rewards (goal, pit, coin, cost per step,
  and whether the coin respawns). Some settings make the robot farm a respawning coin
  forever instead of finishing: that is the reward loophole (reward hacking). The
  activity compares the robot's route with the best possible route for those rewards,
  so it can tell a real loophole from a robot that hasn't explored enough yet.
  Training runs in small chunks per animation frame, so the page stays responsive.

  props: {
    mode?: 'learn' | 'rewards',    // learn: done when the best route reaches the goal after
                                   //   training with at least 2 ε values; rewards: done after
                                   //   editing a reward and training `episodesAfterEdit` episodes
    world?: string[],              // rows: S start, G goal, P pit, C coin, # wall, . floor
    epsilon?: number,              // starting ε (default 0.2)
    seed?: number,
    episodesAfterEdit?: number     // default 50
  }
  metrics: { episodes, epsilonsTried, rewardEdits, loopholeFound, pitShortcut }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import {
    ALPHA,
    DEFAULT_REWARDS,
    DEFAULT_WORLD,
    GAMMA,
    MAX_STEPS,
    agentStep,
    bestAction,
    bestValue,
    createAgent,
    greedyRollout,
    optimalQ,
    parseWorld,
    runEpisode,
    usualState,
    type Agent,
    type AgentStep,
    type Outcome,
    type Rewards,
    type Rollout,
  } from '$lib/sims/qlearning';
  import { sfx } from '$lib/sound';
  import Chart from './parts/GridWorldRobot-Chart.svelte';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const mode: 'learn' | 'rewards' = props.mode === 'rewards' ? 'rewards' : 'learn';
  // svelte-ignore state_referenced_locally
  const world = parseWorld(Array.isArray(props.world) && props.world.length ? props.world : DEFAULT_WORLD);
  // svelte-ignore state_referenced_locally
  const seed = Number(props.seed ?? 10);
  // svelte-ignore state_referenced_locally
  const needAfterEdit = Math.max(1, Math.round(Number(props.episodesAfterEdit ?? 50)));
  // svelte-ignore state_referenced_locally
  const startEpsilon = Math.min(1, Math.max(0, Number(props.epsilon ?? 0.2)));

  const S = 56;
  const ARROW = ['M0 -15 L0 13 M-8 -6 L0 -15 L8 -6'];
  const NAMES = ['up', 'right', 'down', 'left'];
  const SPEEDS = [
    { label: 'Slow', stepMs: 260, episodes: 0 },
    { label: 'Steady', stepMs: 70, episodes: 0 },
    { label: 'Fast', stepMs: 0, episodes: 1 },
    { label: 'Faster', stepMs: 0, episodes: 10 },
    { label: 'Fastest', stepMs: 0, episodes: 40 },
  ];

  let rewards = $state<Rewards>({ ...DEFAULT_REWARDS });
  let epsilon = $state(startEpsilon);
  let speed = $state(3);
  let playing = $state(false);
  let view = $state<'arrows' | 'values'>('arrows');
  let version = $state(0);
  let lastMove = $state<AgentStep | null>(null);
  let rollout = $state<Rollout | null>(null);
  let note = $state(
    mode === 'learn'
      ? 'The robot knows nothing yet: every square is worth 0. Press Play and watch values spread out from the goal.'
      : 'Press Play to train with these rewards. Then change a reward and train again.',
  );

  // Mutated in place while training; `version` tells the view to redraw.
  let agent = $state.raw<Agent>(createAgent(world, { ...DEFAULT_REWARDS }, { epsilon: startEpsilon, seed }));
  let optimalOutcome = $state<Outcome>(greedyRollout(world, DEFAULT_REWARDS, optimalQ(world, DEFAULT_REWARDS)).outcome);
  const epsTried = new Set<string>();
  let rewardEdits = $state(0);
  let sinceEdit = $state(0);
  let loopholeFound = 0;
  let pitShortcut = 0;
  let done = $state(false);
  let reported = '';

  const view$ = $derived.by(() => {
    void version;
    const taken = agent.coinTaken && !rewards.coinRespawns;
    const cells = world.squares.map((sq, i) => {
      const s = usualState(agent, i);
      const open = sq === 'floor' || sq === 'coin';
      return { i, sq, x: (i % world.width) * S, y: Math.floor(i / world.width) * S, v: open ? bestValue(agent.q, s) : 0, a: open ? bestAction(agent.q, s) : -1, open };
    });
    const scale = Math.max(1, ...cells.map((c) => Math.abs(c.v)));
    return { cells, scale, taken, pos: agent.pos, episode: agent.episode, step: agent.steps, history: agent.history };
  });

  const coinShown = $derived(rewards.coinRespawns || !view$.taken);
  const center = (i: number) => [(i % world.width) * S + S / 2, Math.floor(i / world.width) * S + S / 2];
  const routePath = $derived(rollout ? rollout.path.map((p, k) => `${k ? 'L' : 'M'}${center(p)[0]} ${center(p)[1]}`).join(' ') : '');

  function heat(v: number, scale: number) {
    const pct = Math.round(Math.min(1, Math.abs(v) / scale) * 70);
    if (Math.abs(v) < 1e-9) return 'var(--surface-2)';
    return `color-mix(in srgb, ${v > 0 ? 'var(--mint)' : 'var(--rose)'} ${pct}%, var(--surface-2))`;
  }

  const routeText = $derived.by(() => {
    if (!rollout || agent.history.length === 0) return 'Not trained yet';
    const moves = rollout.path.length - 1;
    if (rollout.outcome === 'goal') return `Reaches the goal in ${moves} moves`;
    if (rollout.outcome === 'pit') return `Walks into a pit after ${moves} moves`;
    if (rollout.outcome === 'farming') return 'Circles the coin forever';
    return 'Does not reach the goal yet';
  });

  // ------------------------------------------------------------------ training

  function metrics() {
    return { episodes: agent.history.length, epsilonsTried: epsTried.size, rewardEdits, loopholeFound, pitShortcut };
  }

  function evaluate() {
    rollout = greedyRollout(world, agent.rewards, agent.q);
    const o = rollout.outcome;
    if (agent.history.length === 0) return;
    if (o === 'farming' && optimalOutcome === 'farming' && !loopholeFound) {
      loopholeFound = 1;
      sfx.chime();
    }
    if (o === 'pit' && optimalOutcome === 'pit' && !pitShortcut) pitShortcut = 1;
    note = message();
    const goalMet =
      mode === 'learn' ? o === 'goal' && epsTried.size >= 2 : rewardEdits >= 1 && sinceEdit >= needAfterEdit;
    if (goalMet && !done) {
      done = true;
      sfx.fanfare();
    }
    const m = metrics();
    const key = JSON.stringify([m.loopholeFound, m.pitShortcut]);
    if (done && key !== reported) {
      reported = key;
      oncomplete(m);
    }
  }

  function message() {
    const o = rollout?.outcome;
    if (o === 'farming' && optimalOutcome === 'farming') return 'Loophole! With these rewards, circling the coin forever really scores more than finishing. The robot is doing what the rewards say, not what you meant.';
    if (o === 'farming') return 'The robot found a coin it can farm, but it has not found the goal yet. Finishing would score more here. Try more exploration (a bigger ε).';
    if (o === 'pit' && optimalOutcome === 'pit') return 'With these rewards, falling into a pit costs less than walking to the goal, so the robot jumps in. Another loophole!';
    if (o === 'goal' && mode === 'learn' && epsTried.size < 2) return 'Its best route reaches the goal! Now change ε and keep training, to compare exploring a lot with exploring a little.';
    if (o === 'goal') return mode === 'rewards' && rewardEdits === 0 ? 'It has learned the route. Now change a reward and see whether its behaviour changes.' : 'Its best route reaches the goal. Values near the goal are high, and they spread back towards the start.';
    if (o === 'pit') return 'Its best route still ends in a pit. Keep training: each fall teaches it that square is bad.';
    return 'Still learning: its best route does not reach the goal yet. Keep training.';
  }

  function oneStep() {
    agent.epsilon = epsilon;
    const st = agentStep(agent);
    if (st.ended) endEpisode();
    return st;
  }

  function oneEpisode() {
    agent.epsilon = epsilon;
    runEpisode(agent);
    endEpisode();
  }

  function endEpisode() {
    epsTried.add(epsilon.toFixed(2));
    sinceEdit += 1;
  }

  let raf = 0;
  let lastTime = 0;
  let acc = 0;

  function frame(now: number) {
    if (!playing) return;
    const sp = SPEEDS[speed - 1];
    if (sp.stepMs) {
      acc = Math.min(acc + (lastTime ? now - lastTime : sp.stepMs), sp.stepMs * 4);
      while (acc >= sp.stepMs) {
        acc -= sp.stepMs;
        oneStep();
      }
    } else {
      for (let k = 0; k < sp.episodes; k++) oneEpisode();
    }
    lastTime = now;
    evaluate();
    version += 1;
    raf = requestAnimationFrame(frame);
  }

  function play() {
    playing = !playing;
    lastMove = null;
    sfx.pop();
    if (playing) {
      lastTime = 0;
      acc = 0;
      raf = requestAnimationFrame(frame);
    } else cancelAnimationFrame(raf);
  }

  function step() {
    if (playing) return;
    lastMove = oneStep();
    evaluate();
    version += 1;
  }

  function episodeBtn() {
    if (playing) return;
    oneEpisode();
    evaluate();
    version += 1;
    sfx.pop();
  }

  function restart() {
    const r = { ...rewards };
    agent = createAgent(world, r, { epsilon, seed: seed + rewardEdits });
    optimalOutcome = greedyRollout(world, r, optimalQ(world, r)).outcome;
    sinceEdit = 0;
    lastMove = null;
    rollout = null;
    note = mode === 'rewards' && rewardEdits ? 'New rewards, so learning starts again from nothing. Press Play.' : 'Learning starts again from nothing. Press Play.';
    version += 1;
  }

  function editRewards() {
    rewardEdits += 1;
    restart();
    sfx.pop();
  }

  $effect(() => () => cancelAnimationFrame(raf));

  const mood = $derived(loopholeFound && rollout?.outcome === 'farming' ? 'oops' : rollout?.outcome === 'goal' ? 'cheer' : playing ? 'think' : 'talk');
  const fmt = (v: number) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1));
  const sign = (v: number) => (v > 0 ? `+${v}` : `${v}`);
</script>

<div class={['gw', `mode-${mode}`, { playing }]} data-outcome={rollout?.outcome ?? 'none'} data-done={done ? 'yes' : 'no'}>
  <section class="card world">
    <div class="world-head">
      <p class="eyebrow">{view === 'arrows' ? 'Best move' : 'Best Q-value'} per square</p>
      <div class="seg" role="radiogroup" aria-label="Show on the grid">
        <button class={['seg-btn', 'view-arrows', { on: view === 'arrows' }]} role="radio" aria-checked={view === 'arrows'} onclick={() => (view = 'arrows')}>Arrows</button>
        <button class={['seg-btn', 'view-values', { on: view === 'values' }]} role="radio" aria-checked={view === 'values'} onclick={() => (view = 'values')}>Values</button>
      </div>
    </div>
    <svg viewBox="0 0 {world.width * S} {world.height * S}" role="img" aria-label="Grid world. The robot is on square {view$.pos + 1}. Best route: {routeText}.">
      {#each view$.cells as c (c.i)}
        <rect x={c.x + 1} y={c.y + 1} width={S - 2} height={S - 2} rx="6" class={['sq', c.sq]} style={c.open ? `fill: ${heat(c.v, view$.scale)}` : ''} />
        {#if c.sq === 'goal'}<text x={c.x + S / 2} y={c.y + S / 2 + 9} class="icon">🏁</text>{/if}
        {#if c.sq === 'pit'}<text x={c.x + S / 2} y={c.y + S / 2 + 9} class="icon">🕳️</text>{/if}
        {#if c.sq === 'coin' && coinShown}<text x={c.x + S / 2} y={c.y + S / 2 + 9} class="icon coin">🪙</text>{/if}
        {#if c.open && view === 'arrows' && c.a >= 0}
          <path d={ARROW[0]} transform="translate({c.x + S / 2} {c.y + S / 2}) rotate({c.a * 90})" class="arrow" />
        {/if}
        {#if c.open && view === 'values'}
          <text x={c.x + S / 2} y={c.y + S - 7} class="val">{fmt(c.v)}</text>
        {/if}
        {#if c.i === world.start}<text x={c.x + 6} y={c.y + 15} class="start">S</text>{/if}
      {/each}
      {#if routePath && agent.history.length}<path d={routePath} class={['route', rollout?.outcome]} />{/if}
      <g class="robot" style="transform: translate({center(view$.pos)[0]}px, {center(view$.pos)[1]}px)">
        <circle r="17" class="robot-bg" />
        <text y="8" class="icon">🤖</text>
      </g>
    </svg>
    <div class="legend">
      {#if mode === 'rewards'}
        <div class="editor">
          <label><span>🏁 Goal <b class="mono">{sign(rewards.goal)}</b></span><input class="r-goal" type="range" min="0" max="20" step="1" bind:value={rewards.goal} onchange={editRewards} /></label>
          <label><span>🕳️ Pit <b class="mono">{sign(rewards.pit)}</b></span><input class="r-pit" type="range" min="-20" max="0" step="1" bind:value={rewards.pit} onchange={editRewards} /></label>
          <label><span>🪙 Coin <b class="mono">{sign(rewards.coin)}</b></span><input class="r-coin" type="range" min="0" max="20" step="1" bind:value={rewards.coin} onchange={editRewards} /></label>
          <label><span>👣 Each step <b class="mono">{sign(rewards.step)}</b></span><input class="r-step" type="range" min="-2" max="0" step="0.1" bind:value={rewards.step} onchange={editRewards} /></label>
          <label class="check"><input class="r-respawn" type="checkbox" bind:checked={rewards.coinRespawns} onchange={editRewards} /> Coin comes back after it's collected</label>
        </div>
      {:else}
        <p class="rewards-ro">Rewards: 🏁 goal <b class="mono">{sign(rewards.goal)}</b> · 🕳️ pit <b class="mono">{sign(rewards.pit)}</b> · 🪙 coin <b class="mono">{sign(rewards.coin)}</b> (once) · 👣 each step <b class="mono">{sign(rewards.step)}</b></p>
      {/if}
    </div>
  </section>

  <section class="side">
    <div class="card panel">
      <div class="chart-head">
        <p class="eyebrow">Reward per episode</p>
        <p class="stats mono">episode {view$.episode} · step {view$.step}/{MAX_STEPS}</p>
      </div>
      <Chart history={view$.history} {version} />
    </div>

    <div class="card panel controls">
      <div class="buttons">
        <Button class="play-btn" onclick={play}>{#if playing}⏸ Pause{:else}<Icon name="play" size={18} /> Play{/if}</Button>
        <Button variant="secondary" class="step-btn" onclick={step} disabled={playing}>Step</Button>
        <Button variant="secondary" class="episode-btn" onclick={episodeBtn} disabled={playing}>+1 episode</Button>
        <Button variant="ghost" class="reset-btn" onclick={() => { if (!playing) restart(); }} disabled={playing}><Icon name="retry" size={18} /> Forget</Button>
      </div>
      <div class="sliders">
        <label class="slider">
          <span>Speed: <b>{SPEEDS[speed - 1].label}</b></span>
          <input class="speed" type="range" min="1" max={SPEEDS.length} step="1" bind:value={speed} aria-valuetext={SPEEDS[speed - 1].label} />
        </label>
        <label class="slider">
          <span>Exploring ε = <b class="mono">{epsilon.toFixed(2)}</b> <small>({Math.round(epsilon * 100)}% random moves)</small></span>
          <input class="epsilon" type="range" min="0" max="1" step="0.05" bind:value={epsilon} />
        </label>
      </div>
      <p class="fixed mono">learning rate α = {ALPHA} · discount γ = {GAMMA} · max {MAX_STEPS} steps per episode</p>
    </div>

    <div class="status">
      <Bit size={tier === 1 ? 70 : 54} {mood} color={avatarColor} upgraded={tier === 2} />
      <div>
        <p class="route-line">Best route now: <b class={['route-text', rollout?.outcome]}>{routeText}</b></p>
        {#if lastMove}<p class="last mono">Step: moved {NAMES[lastMove.action]}{lastMove.explored ? ' (exploring)' : ''} · reward {lastMove.reward > 0 ? '+' : ''}{lastMove.reward.toFixed(1)}</p>{/if}
        <p class="note" aria-live="polite">{note}</p>
      </div>
    </div>
  </section>
</div>

<style>
  .gw {
    display: grid;
    grid-template-columns: minmax(0, 0.86fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .world,
  .panel {
    padding: 10px 14px;
  }
  .world-head,
  .chart-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 4px;
  }
  .eyebrow,
  .stats {
    margin: 0;
  }
  .stats {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  svg {
    width: 100%;
    max-width: 392px;
    height: auto;
    display: block;
    margin: 0 auto;
  }
  .mode-rewards svg {
    max-width: 336px;
  }
  .sq.wall {
    fill: color-mix(in srgb, var(--ink) 62%, var(--surface));
  }
  :global([data-theme='dark']) .sq.wall {
    fill: color-mix(in srgb, var(--ink) 22%, var(--bg));
  }
  .sq.goal {
    fill: color-mix(in srgb, var(--mint) 45%, var(--surface));
  }
  .sq.pit {
    fill: color-mix(in srgb, var(--rose) 35%, var(--surface));
  }
  .icon {
    font-family: var(--font-emoji);
    font-size: 25px;
    text-anchor: middle;
  }
  .arrow {
    fill: none;
    stroke: var(--ink);
    stroke-width: 3.2;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.8;
  }
  .val {
    font-family: var(--font-mono);
    font-size: 12px;
    text-anchor: middle;
    fill: var(--ink);
  }
  .start {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
    fill: var(--ink-soft);
  }
  .route {
    fill: none;
    stroke: var(--primary);
    stroke-width: 3;
    stroke-dasharray: 5 5;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.75;
  }
  .route.farming {
    stroke: var(--coral);
  }
  .robot {
    transition: transform 0.12s linear;
  }
  .robot-bg {
    fill: var(--surface);
    stroke: var(--accent);
    stroke-width: 3;
  }
  .legend {
    margin-top: 8px;
  }
  .rewards-ro {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .editor {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px 14px;
  }
  .editor label {
    display: grid;
    gap: 0;
    font-size: var(--fs-tiny);
  }
  .editor .check {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
  }
  .check input {
    width: 22px;
    height: 22px;
    accent-color: var(--accent);
  }
  input[type='range'] {
    width: 100%;
    height: 30px;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .controls {
    display: grid;
    gap: 2px;
  }
  .sliders {
    display: grid;
    grid-template-columns: 1fr 1.25fr;
    gap: 16px;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 4px;
  }
  .slider {
    display: grid;
    font-size: var(--fs-small);
  }
  .slider small {
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .fixed {
    margin: 0;
    font-size: 12px;
    color: var(--ink-faint);
  }
  .seg {
    display: flex;
    gap: 4px;
  }
  .seg-btn {
    min-height: 44px;
    min-width: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-tiny);
  }
  .seg-btn.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .status {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .status p {
    margin: 0;
  }
  .route-line {
    font-size: var(--fs-small);
  }
  .route-text.goal {
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .route-text.goal {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .route-text.farming,
  .route-text.pit {
    color: color-mix(in srgb, var(--coral) var(--text-keep), var(--text-mix));
  }
  .last {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .note {
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }

  /* Phones. */
  @media (max-width: 640px) {
    .editor,
    .sliders {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
