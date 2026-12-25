<!--
  Tic-Tac-Toe Search (Lab 10): play noughts and crosses against a game-tree search (minimax).
  Choose how far ahead the AI looks: 1 move, 2 moves, 4 moves, or to the end of every game.
  After each AI move, a small game tree shows the moves it considered, the score minimax
  gave each one (win, draw, loss, or "unclear" when it couldn't see far enough), and how
  many positions it searched. A short-sighted AI can be beaten; one that sees to the end
  never loses. "Score my moves" shows the same scores for the student's own options.
  Done after finishing `gamesNeeded` games against at least two different look-aheads
  (any result counts).

  props: { depths?: number[], startDepth?: number, gamesNeeded?: number, seed?: number }
  metrics: { games, wins, draws, losses, depthsTried, maxSearched }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { rng } from '$lib/sims/random';
  import { aiMove, analyse, emptyBoard, isOver, toMove, verdict, winner, winningLine, type Analysis, type Board, type Mark } from '$lib/sims/tictactoe';
  import { sfx } from '$lib/sound';
  import { pace } from './parts/motion';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const depths: number[] = (Array.isArray(props.depths) ? props.depths : [1, 2, 4, 9]).map(Number).filter((d: number) => d >= 1 && d <= 9);
  // svelte-ignore state_referenced_locally
  const gamesNeeded = Math.max(1, Math.round(Number(props.gamesNeeded ?? 2)));
  // svelte-ignore state_referenced_locally
  const seed = Number(props.seed ?? 3);
  // svelte-ignore state_referenced_locally
  let depth = $state<number>(depths.includes(Number(props.startDepth)) ? Number(props.startDepth) : depths[0]);

  const YOU: Mark = 'X';
  const AI: Mark = 'O';
  const depthLabel = (d: number) => (d >= 9 ? 'To the end' : d === 1 ? '1 move' : `${d} moves`);

  let board = $state<Board>(emptyBoard());
  let aiFirst = $state(false);
  let thinking = $state(false);
  let last = $state<{ board: Board; analysis: Analysis; chosen: number; depth: number } | null>(null);
  let showScores = $state(false);
  let games = $state(0);
  let tally = $state({ wins: 0, draws: 0, losses: 0 });
  let maxSearched = $state(0);
  // svelte-ignore state_referenced_locally
  let line = $state(`You are ✕. The AI is ◯ and looks ${depthLabel(depth).toLowerCase()} ahead. Your move!`);
  let mood = $state('talk');
  const tried = new Set<number>();
  let gameDepths = new Set<number>();
  let done = false;
  let gameNo = 0;
  let rand = rng(seed);

  const over = $derived(isOver(board));
  const turn = $derived(toMove(board));
  const yourTurn = $derived(!over && !thinking && turn === YOU);
  const win = $derived(winningLine(board));
  const yourOptions = $derived(showScores && yourTurn ? analyse(board, depth) : null);
  const phase = $derived(over ? 'over' : yourTurn ? 'you' : 'ai');

  function play(cell: number) {
    if (!yourTurn || board[cell]) return;
    board[cell] = YOU;
    sfx.pop();
    if (isOver(board)) return finish();
    void aiTurn();
  }

  async function aiTurn() {
    thinking = true;
    line = 'The AI is searching the game tree…';
    mood = 'think';
    await new Promise((r) => setTimeout(r, pace(380)));
    const before = [...board];
    const { cell, analysis } = aiMove(before, depth, rand);
    gameDepths.add(depth);
    maxSearched = Math.max(maxSearched, analysis.nodes);
    last = { board: before, analysis, chosen: cell, depth };
    board[cell] = AI;
    thinking = false;
    if (isOver(board)) return finish();
    const v = verdict(analysis.moves.find((m) => m.cell === cell)!);
    mood = 'talk';
    line =
      v === 'win'
        ? `It searched ${analysis.nodes.toLocaleString()} positions and found a forced win. Can you still stop it?`
        : v === 'loss'
          ? `It searched ${analysis.nodes.toLocaleString()} positions. Every move it could see loses, so it picked one anyway.`
          : v === 'draw'
            ? `It searched ${analysis.nodes.toLocaleString()} positions: with best play from here, it's a draw.`
            : `It searched ${analysis.nodes.toLocaleString()} positions, but it can't see the end of the game from here.`;
  }

  function finish() {
    const w = winner(board);
    games += 1;
    for (const d of gameDepths) tried.add(d);
    if (w === YOU) {
      tally.wins += 1;
      mood = 'cheer';
      line = `You won! Looking ${depthLabel(Math.min(...gameDepths)).toLowerCase()} ahead, the AI couldn't see your trap coming.`;
      sfx.chime();
    } else if (w === AI) {
      tally.losses += 1;
      mood = 'talk';
      line = 'The AI won this one. It spotted a line of three that wasn’t blocked in time.';
      sfx.soft();
    } else {
      tally.draws += 1;
      mood = 'talk';
      line = gameDepths.has(9) ? 'A draw. When both sides play perfectly, tic-tac-toe always ends in a draw.' : 'A draw! Nobody got three in a row.';
      sfx.chime();
    }
    if (!done && games >= gamesNeeded && tried.size >= Math.min(2, depths.length)) {
      done = true;
      sfx.fanfare();
    }
    if (done) oncomplete({ games, wins: tally.wins, draws: tally.draws, losses: tally.losses, depthsTried: tried.size, maxSearched });
    if (!done && games >= gamesNeeded) line += ' Now try a different look-ahead.';
  }

  function newGame() {
    board = emptyBoard();
    last = null;
    gameDepths = new Set();
    gameNo += 1;
    rand = rng(seed + gameNo * 13);
    mood = 'talk';
    line = aiFirst ? 'The AI goes first this time.' : `New game. The AI looks ${depthLabel(depth).toLowerCase()} ahead. Your move!`;
    sfx.pop();
    if (aiFirst) void aiTurn();
  }

  function setDepth(d: number) {
    depth = d;
    sfx.pop();
    if (!over && !thinking) line = `The AI will now look ${depthLabel(d).toLowerCase()} ahead.`;
  }

  // ---------------------------------------------------------------- drawing

  const TW = 540;
  const TH = 176;
  const ROOT = 52;
  const KID = 44;
  const KY = 96;
  const kids = $derived(last ? last.analysis.moves : []);
  const kidX = (i: number, n: number) => (n <= 1 ? TW / 2 : 30 + (i * (TW - 60)) / (n - 1));
  const label = (v: string) => (v === 'win' ? 'win' : v === 'loss' ? 'loss' : v === 'draw' ? 'draw' : '?');
  const scoreText = (s: number) => (s > 0 ? `+${s}` : `${s}`);
  const cellName = (i: number) => `row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}`;
</script>

{#snippet mini(b: Board, x: number, y: number, size: number, hi: number, k: string)}
  <g transform="translate({x - size / 2} {y})" class={['mini', k]}>
    <rect width={size} height={size} rx="6" class="mini-bg" />
    {#each [1, 2] as g}
      <line x1={(size * g) / 3} y1="4" x2={(size * g) / 3} y2={size - 4} class="mini-grid" />
      <line y1={(size * g) / 3} x1="4" y2={(size * g) / 3} x2={size - 4} class="mini-grid" />
    {/each}
    {#each b as c, i}
      {#if c}
        <text x={((i % 3) + 0.5) * (size / 3)} y={(Math.floor(i / 3) + 0.5) * (size / 3) + size / 10} class={['mini-mark', c === 'X' ? 'x' : 'o', { hi: i === hi }]} style="font-size: {size / 3.4}px">{c === 'X' ? '✕' : '◯'}</text>
      {/if}
    {/each}
  </g>
{/snippet}

<div class="ttt" data-state={phase} data-games={games}>
  <section class="card play">
    <Fit>
      <div class="board" role="group" aria-label="Tic-tac-toe board">
        {#each board as c, i}
          {const opt = $derived(yourOptions?.moves.find((m) => m.cell === i))}
          <button
            class={['cell', c === 'X' ? 'x' : c === 'O' ? 'o' : '', { win: win?.includes(i), chosen: last?.chosen === i && !over }]}
            disabled={!yourTurn || !!c}
            aria-label="{cellName(i)}: {c === 'X' ? 'cross' : c === 'O' ? 'nought' : 'empty'}{opt ? `, scores ${label(verdict(opt))}` : ''}"
            onclick={() => play(i)}
          >
            {#if c}<span class="mark">{c === 'X' ? '✕' : '◯'}</span>{/if}
            {#if opt}<span class={['opt', verdict(opt)]}>{label(verdict(opt))}</span>{/if}
          </button>
        {/each}
      </div>
    </Fit>
    <div class="play-foot">
      <p class="tally mono">games {games} · you won {tally.wins} · draws {tally.draws} · AI won {tally.losses}</p>
      <div class="row">
        <Button variant={over ? 'primary' : 'secondary'} class="new-game" onclick={newGame} disabled={thinking}>New game</Button>
        <label class="check"><input type="checkbox" bind:checked={aiFirst} /> AI goes first</label>
      </div>
    </div>
  </section>

  <section class="side">
    <div class="card panel">
      <p class="eyebrow">How far the AI looks ahead</p>
      <div class="depths" role="radiogroup" aria-label="How far the AI looks ahead">
        {#each depths as d}
          <button class={['depth', `d${d}`, { on: depth === d }]} role="radio" aria-checked={depth === d} onclick={() => setDepth(d)} disabled={thinking}>{depthLabel(d)}</button>
        {/each}
      </div>
      <label class="check"><input type="checkbox" class="score-toggle" bind:checked={showScores} /> Score my moves (the same search, for you)</label>
    </div>

    <div class="card panel tree-card">
      <div class="tree-head">
        <p class="eyebrow">The AI's last search</p>
        {#if last}<p class="mono searched">{last.analysis.nodes.toLocaleString()} positions searched</p>{/if}
      </div>
      <svg viewBox="0 0 {TW} {TH}" role="img" aria-label={last ? `Game tree: ${kids.length} possible moves; it chose ${cellName(last.chosen)}.` : 'No search yet.'}>
        {#if last}
          {#each kids as m, i}
            <line x1={TW / 2} y1={6 + ROOT} x2={kidX(i, kids.length)} y2={KY} class={['edge', { chosen: m.cell === last.chosen }]} />
          {/each}
          {@render mini(last.board, TW / 2, 6, ROOT, -1, 'root')}
          {#each kids as m, i}
            {const after = $derived(last.board.map((c, j) => (j === m.cell ? AI : c)))}
            {@render mini(after, kidX(i, kids.length), KY, KID, m.cell, m.cell === last.chosen ? 'chosen' : '')}
            <text x={kidX(i, kids.length)} y={KY + KID + 16} class={['score', verdict(m)]}>{label(verdict(m))}</text>
            <text x={kidX(i, kids.length)} y={KY + KID + 31} class="score-n">{scoreText(m.score)}</text>
          {/each}
        {:else}
          <text x={TW / 2} y={TH / 2} class="empty">Make a move: the AI's search tree appears here.</text>
        {/if}
      </svg>
      <p class="key">Scores for the AI: win <b class="mono">+</b> (sooner is higher), loss <b class="mono">−</b>, draw <b class="mono">0</b>, and <b class="mono">?</b> when it stopped looking before the game ended.</p>
    </div>

    <div class="status">
      <Bit size={tier === 1 ? 70 : 54} {mood} color={avatarColor} upgraded={tier === 2} />
      <p class="line" aria-live="polite">{line}</p>
    </div>
  </section>
</div>

<style>
  .ttt {
    display: grid;
    grid-template-columns: minmax(0, 0.7fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .play {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: center;
  }
  .board {
    display: grid;
    grid-template-columns: repeat(3, 92px);
    grid-template-rows: repeat(3, 92px);
    gap: 8px;
  }
  .cell {
    position: relative;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface-2);
    color: var(--ink);
    font-size: 48px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
  }
  .cell:disabled {
    cursor: default;
  }
  .cell:not(:disabled):hover {
    border-color: var(--accent);
  }
  .cell.x .mark {
    color: var(--primary);
  }
  .cell.o .mark {
    color: color-mix(in srgb, var(--accent) var(--text-keep), var(--text-mix));
  }
  .cell.chosen {
    border-color: var(--accent);
  }
  .cell.win {
    background: var(--sun-soft);
    border-color: var(--sun);
  }
  .mark {
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .opt {
    position: absolute;
    bottom: 6px;
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--ink-soft);
  }
  .opt.win {
    color: var(--mint-ink);
    background: var(--mint-soft);
  }
  .opt.loss {
    color: var(--amber-ink);
    background: var(--rose-soft);
  }
  .play-foot {
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
  }
  .tally {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .row {
    display: flex;
    gap: 14px;
    align-items: center;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    font-size: var(--fs-small);
  }
  .check input {
    width: 22px;
    height: 22px;
    accent-color: var(--accent);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .panel {
    padding: 10px 14px;
  }
  .panel .eyebrow {
    margin: 0 0 6px;
  }
  .depths {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .depth {
    min-height: 44px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
  }
  .depth.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .tree-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
  }
  .searched {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .edge {
    stroke: var(--line);
    stroke-width: 2;
  }
  .edge.chosen {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .mini-bg {
    fill: var(--surface-2);
    stroke: var(--line);
  }
  .chosen .mini-bg {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .mini-grid {
    stroke: var(--ink-faint);
    stroke-width: 1.2;
  }
  .mini-mark {
    text-anchor: middle;
    font-weight: 700;
  }
  .mini-mark.x {
    fill: var(--primary);
  }
  .mini-mark.o {
    fill: var(--ink-soft);
  }
  .mini-mark.o.hi {
    fill: var(--accent);
  }
  .score,
  .score-n {
    text-anchor: middle;
    font-family: var(--font-mono);
    font-size: 12px;
    fill: var(--ink-soft);
  }
  .score {
    font-weight: 700;
  }
  .score.win {
    fill: var(--mint);
  }
  .score.loss {
    fill: var(--coral);
  }
  .empty {
    text-anchor: middle;
    fill: var(--ink-soft);
    font-size: 14px;
  }
  .key {
    margin: 2px 0 0;
    font-size: 12px;
    color: var(--ink-soft);
  }
  .status {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .line {
    margin: 0;
  }
</style>
