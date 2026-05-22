import { describe, expect, it } from 'vitest';
import { aiMove, analyse, countGameTree, emptyBoard, freeCells, isOver, other, toMove, verdict, winner, type Board, type Mark } from './tictactoe';

const b = (rows: string): Board => rows.replace(/\s/g, '').split('').map((c) => (c === '.' ? '' : (c as 'X' | 'O')));
const first = () => 0;

/** Plays the full-sight AI against every possible sequence of opponent moves. */
function worstResultFor(ai: Mark, board: Board = emptyBoard()): 'win' | 'draw' | 'loss' {
  const w = winner(board);
  if (w) return w === ai ? 'win' : 'loss';
  if (isOver(board)) return 'draw';
  if (toMove(board) === ai) {
    const { cell } = aiMove(board, 9, first);
    const next = [...board];
    next[cell] = ai;
    return worstResultFor(ai, next);
  }
  let worst: 'win' | 'draw' | 'loss' = 'win';
  for (const i of freeCells(board)) {
    const next = [...board];
    next[i] = other(ai);
    const r = worstResultFor(ai, next);
    if (r === 'loss') return 'loss';
    if (r === 'draw') worst = 'draw';
  }
  return worst;
}

describe('tic-tac-toe search (Lab 10)', () => {
  it('counts the whole game tree: 549,946 positions and 255,168 games', () => {
    expect(countGameTree()).toEqual({ positions: 549946, games: 255168 });
  });

  it('spots wins and whose turn it is', () => {
    expect(winner(b('XXX ... OO.'))).toBe('X');
    expect(winner(b('XO. XO. .O.'))).toBe('O');
    expect(winner(b('XOX XOO OXX'))).toBe(null);
    expect(toMove(b('X.. ... ...'))).toBe('O');
    expect(toMove(b('XO. ... ...'))).toBe('X');
  });

  it('never loses when it can see to the end of every game', () => {
    expect(worstResultFor('O')).not.toBe('loss');
    expect(worstResultFor('X')).not.toBe('loss');
  });

  it('draws against itself with perfect play', () => {
    let board = emptyBoard();
    while (!isOver(board)) board[aiMove(board, 9, first).cell] = toMove(board);
    expect(winner(board)).toBe(null);
  });

  it('looking 1 move ahead: takes a win, but cannot see a threat', () => {
    // O to move: O wins at 7 (1-4-7), even though X threatens 6 (0-3-6).
    const win = analyse(b('XOX XO. ...'), 1);
    expect(win.best).toEqual([7]);
    // X threatens to win at 2; one move of look-ahead sees nothing special about blocking.
    const threat = analyse(b('XX. O.. ...'), 1);
    expect(threat.best.length).toBeGreaterThan(1);
    expect(threat.moves.every((m) => verdict(m) === 'unclear')).toBe(true);
  });

  it('looking 2 moves ahead: blocks the threat', () => {
    const a = analyse(b('XX. O.. ...'), 2);
    expect(a.best).toEqual([2]);
    expect(verdict(a.moves.find((m) => m.cell === 2)!)).toBe('unclear');
    expect(verdict(a.moves.find((m) => m.cell === 5)!)).toBe('loss');
  });

  it('labels a proven draw as a draw only when it saw every game to the end', () => {
    const board = b('XOX XOO OX.');
    expect(verdict(analyse(board, 9).moves[0])).toBe('draw');
  });

  it('searches far fewer positions when it looks less far ahead', () => {
    const board = b('X.. ... ...');
    const full = analyse(board, 9).nodes;
    const short = analyse(board, 2).nodes;
    expect(full).toBeGreaterThan(50000);
    expect(short).toBeLessThan(100);
  });

  it('breaks ties with the seeded random it is given', () => {
    const board = emptyBoard();
    const a = aiMove(board, 1, () => 0).cell;
    const z = aiMove(board, 1, () => 0.99).cell;
    expect(a).not.toBe(z);
  });
});
