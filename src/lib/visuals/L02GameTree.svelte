<!--
  Lab 2 · Game trees: a noughts-and-crosses position branching into possible moves,
  and each of those into possible replies. The branches fan out gently. Decorative.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();

  type Board = string; // 9 cells, '.', 'X' or 'O'
  const root: Board = 'X.O.X...O';
  const moves: Board[] = ['XXO.X...O', 'X.OXX...O', 'X.O.X.X.O'];
  const replies = [
    ['XXO.XO..O', 'XXOOX...O'],
    ['X.OXXO..O', 'XOOXX...O'],
    ['X.OOX.X.O', 'X.O.XOX.O'],
  ];
  const B = 54;
  const b2 = 34;
  const cell = (b: Board, i: number) => b[i] === '.' ? '' : b[i];
</script>

{#snippet board(b: Board, x: number, y: number, size: number, cls: string, prev: Board | null)}
  <g transform="translate({x - size / 2} {y})" class={['board', cls]}>
    <rect width={size} height={size} rx={size / 8} class="bg" />
    <path d="M {size / 3} 3 V {size - 3} M {(2 * size) / 3} 3 V {size - 3} M 3 {size / 3} H {size - 3} M 3 {(2 * size) / 3} H {size - 3}" class="grid" />
    {#each Array.from({ length: 9 }) as _, i (i)}
      {#if cell(b, i)}
        <text x={((i % 3) + 0.5) * (size / 3)} y={(Math.floor(i / 3) + 0.5) * (size / 3) + size / 12} text-anchor="middle" class={['mark', cell(b, i) === 'X' ? 'x' : 'o', { fresh: prev && prev[i] !== b[i] }]} style="font-size: {size / 3.4}px">{cell(b, i)}</text>
      {/if}
    {/each}
  </g>
{/snippet}

<svg class={['game-tree', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="A game tree: one noughts-and-crosses position branches into three possible moves, and each move into two possible replies." style="--c: {color}">
  {#each moves as _, i (i)}
    <line x1="200" y1={8 + B} x2={80 + i * 120} y2="100" class="branch" style="animation-delay: {i * 0.08}s" />
    {#each replies[i] as _, j (j)}
      <line x1={80 + i * 120} y1={100 + B} x2={80 + i * 120 + (j ? 30 : -30)} y2="196" class="branch twig" style="animation-delay: {0.3 + i * 0.1 + j * 0.05}s" />
    {/each}
  {/each}
  {@render board(root, 200, 8, B, 'root', null)}
  {#each moves as m, i (i)}
    {@render board(m, 80 + i * 120, 100, B, 'move', root)}
    {#each replies[i] as r, j (j)}
      {@render board(r, 80 + i * 120 + (j ? 30 : -30), 196, b2, 'reply', m)}
    {/each}
  {/each}
  <text x="398" y="172" text-anchor="end" class="lvl">X moves</text>
  <text x="398" y="248" text-anchor="end" class="lvl">O replies</text>
</svg>

<style>
  .game-tree {
    width: 100%;
    max-width: 400px;
    height: auto;
  }
  .bg {
    fill: var(--surface);
    stroke: var(--line);
    stroke-width: 2;
  }
  .root .bg {
    stroke: var(--c);
    stroke-width: 3;
  }
  .grid {
    stroke: var(--ink-faint);
    stroke-width: 1.5;
  }
  .mark {
    font-family: var(--font-mono);
    font-weight: 700;
  }
  .mark.x {
    fill: var(--ink);
  }
  .mark.o {
    fill: color-mix(in srgb, var(--c) 80%, var(--ink));
  }
  .mark.fresh {
    paint-order: stroke;
    stroke: color-mix(in srgb, var(--sun) 70%, transparent);
    stroke-width: 5px;
  }
  .branch {
    stroke: color-mix(in srgb, var(--c) 55%, var(--line));
    stroke-width: 3;
    stroke-linecap: round;
    stroke-dasharray: 160;
    animation: grow 0.8s var(--ease-out) both;
  }
  .twig {
    stroke-width: 2;
  }
  .lvl {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
  }
  @keyframes grow {
    from {
      stroke-dashoffset: 160;
    }
    to {
      stroke-dashoffset: 0;
    }
  }
</style>
