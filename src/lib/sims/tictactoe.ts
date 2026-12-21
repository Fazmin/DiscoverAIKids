/**
 * Lab 10 "Game-playing AI": tic-tac-toe search. Minimax looks ahead through the game
 * tree; a depth limit makes it short-sighted (positions it can't see to the end score 0,
 * "unclear"). Pure; ties between equally good moves are broken by a seeded random.
 *
 * A board is 9 cells, row by row: 'X', 'O' or '' (empty).
 */

export type Mark = 'X' | 'O';
export type Cell = Mark | '';
export type Board = Cell[];

export const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export const emptyBoard = (): Board => Array(9).fill('');
export const other = (m: Mark): Mark => (m === 'X' ? 'O' : 'X');
export const freeCells = (b: Board) => b.flatMap((c, i) => (c ? [] : [i]));

export function winner(b: Board): Mark | null {
  for (const [p, q, r] of LINES) if (b[p] && b[p] === b[q] && b[p] === b[r]) return b[p] as Mark;
  return null;
}

export function winningLine(b: Board): number[] | null {
  for (const l of LINES) if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return l;
  return null;
}

export const isOver = (b: Board) => winner(b) !== null || freeCells(b).length === 0;

/** Whose turn it is, given that X always moves first. */
export const toMove = (b: Board): Mark => (b.filter((c) => c === 'X').length > b.filter((c) => c === 'O').length ? 'O' : 'X');

/** Score of a finished or cut-off position for `me`: a win soon beats a win later. */
const WIN = 10;

type Search = { nodes: number; cut: boolean };

function minimax(b: Board, me: Mark, turn: Mark, depthLeft: number, ply: number, s: Search): number {
  s.nodes += 1;
  const w = winner(b);
  if (w) return w === me ? WIN - ply : ply - WIN;
  const free = freeCells(b);
  if (free.length === 0) return 0;
  if (depthLeft === 0) {
    s.cut = true;
    return 0;
  }
  let best = turn === me ? -Infinity : Infinity;
  for (const i of free) {
    b[i] = turn;
    const v = minimax(b, me, other(turn), depthLeft - 1, ply + 1, s);
    b[i] = '';
    best = turn === me ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}

/** `cut`: the search stopped before the end of some games, so a 0 means "unclear", not "draw". */
export type MoveScore = { cell: number; score: number; cut: boolean };
export type Analysis = { moves: MoveScore[]; nodes: number; best: number[] };

/**
 * Looks `depth` moves ahead (counting this one) for the player to move. `depth` 9 sees
 * every game to the end. Returns every move's score, the moves tied for best, and how
 * many positions the search visited.
 */
export function analyse(board: Board, depth: number): Analysis {
  const b = [...board];
  const me = toMove(b);
  const s: Search = { nodes: 0, cut: false };
  const moves = freeCells(b).map((cell) => {
    b[cell] = me;
    s.cut = false;
    const score = minimax(b, me, other(me), depth - 1, 1, s);
    b[cell] = '';
    return { cell, score, cut: s.cut };
  });
  const top = Math.max(...moves.map((m) => m.score));
  return { moves, nodes: s.nodes, best: moves.filter((m) => m.score === top).map((m) => m.cell) };
}

/** The move an AI with this look-ahead plays (a seeded pick among equally good moves). */
export function aiMove(board: Board, depth: number, rand: () => number): { cell: number; analysis: Analysis } {
  const analysis = analyse(board, depth);
  const cell = analysis.best[Math.floor(rand() * analysis.best.length)] ?? -1;
  return { cell, analysis };
}

/** What a move's score means for the player making it. */
export function verdict(m: MoveScore): 'win' | 'loss' | 'draw' | 'unclear' {
  return m.score > 0 ? 'win' : m.score < 0 ? 'loss' : m.cut ? 'unclear' : 'draw';
}

/** Every position in the complete game tree, from the empty board (for the fact in the lesson). */
export function countGameTree(b: Board = emptyBoard(), turn: Mark = 'X'): { positions: number; games: number } {
  if (winner(b) || freeCells(b).length === 0) return { positions: 1, games: 1 };
  let positions = 1;
  let games = 0;
  for (const i of freeCells(b)) {
    b[i] = turn;
    const sub = countGameTree(b, other(turn));
    b[i] = '';
    positions += sub.positions;
    games += sub.games;
  }
  return { positions, games };
}
