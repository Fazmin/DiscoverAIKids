import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REWARDS,
  DEFAULT_WORLD,
  MAX_STEPS,
  agentStep,
  bestAction,
  createAgent,
  greedyRollout,
  move,
  movingAverage,
  optimalQ,
  parseWorld,
  shortestPath,
  stateOf,
  train,
  usualState,
  type Rewards,
} from './qlearning';

const world = parseWorld(DEFAULT_WORLD);
const at = (x: number, y: number) => y * world.width + x;

describe('grid world (Lab 10)', () => {
  it('reads the start, goal, pits, coin and walls', () => {
    expect(world.width).toBe(7);
    expect(world.height).toBe(5);
    expect(world.start).toBe(at(0, 0));
    expect(world.squares[at(6, 4)]).toBe('goal');
    expect(world.squares[at(2, 2)]).toBe('coin');
    expect(world.squares.filter((s) => s === 'pit')).toHaveLength(3);
    expect(world.squares[at(1, 1)]).toBe('wall');
    expect(shortestPath(world)).toBe(10);
  });

  it('bumps into walls and edges, and pays rewards on arrival', () => {
    const up = move(world, DEFAULT_REWARDS, at(0, 0), false, 0);
    expect(up.pos).toBe(at(0, 0));
    expect(up.reward).toBeCloseTo(-0.1);
    const coin = move(world, DEFAULT_REWARDS, at(2, 1), false, 2);
    expect(coin).toMatchObject({ pos: at(2, 2), gotCoin: true, coinTaken: true });
    expect(coin.reward).toBeCloseTo(0.9);
    expect(move(world, DEFAULT_REWARDS, at(2, 1), true, 2).gotCoin).toBe(false);
    const respawn = { ...DEFAULT_REWARDS, coinRespawns: true };
    expect(move(world, respawn, at(2, 1), false, 2)).toMatchObject({ gotCoin: true, coinTaken: false });
    expect(move(world, DEFAULT_REWARDS, at(6, 3), false, 2)).toMatchObject({ end: 'goal' });
    expect(move(world, DEFAULT_REWARDS, at(4, 0), false, 2)).toMatchObject({ end: 'pit' });
  });

  it('learns, with a fixed seed, to walk a shortest route to the goal', () => {
    const ag = createAgent(world, DEFAULT_REWARDS, { epsilon: 0.2, seed: 10 });
    train(ag, 300);
    const roll = greedyRollout(world, DEFAULT_REWARDS, ag.q);
    expect(roll.outcome).toBe('goal');
    expect(roll.path.length - 1).toBe(shortestPath(world));
    // Later episodes earn more reward than the first ones.
    const early = ag.history.slice(0, 20).reduce((a, b) => a + b, 0) / 20;
    const late = ag.history.slice(-20).reduce((a, b) => a + b, 0) / 20;
    expect(late).toBeGreaterThan(early);
  });

  it('reaches the goal at every exploration setting the slider offers', () => {
    for (const epsilon of [0, 0.1, 0.3, 0.5]) {
      const ag = createAgent(world, DEFAULT_REWARDS, { epsilon, seed: 10 });
      train(ag, 400);
      expect(greedyRollout(world, DEFAULT_REWARDS, ag.q).outcome, `ε = ${epsilon}`).toBe('goal');
    }
  });

  it('is the same every time with the same seed', () => {
    const a = createAgent(world, DEFAULT_REWARDS, { seed: 4 });
    const b = createAgent(world, DEFAULT_REWARDS, { seed: 4 });
    train(a, 50);
    train(b, 50);
    expect(Array.from(a.q)).toEqual(Array.from(b.q));
    expect(a.history).toEqual(b.history);
  });

  it('finds the loophole: a respawning coin worth more than the goal gets farmed forever', () => {
    const r: Rewards = { ...DEFAULT_REWARDS, coin: 12, coinRespawns: true };
    const ag = createAgent(world, r, { epsilon: 0.2, seed: 10 });
    train(ag, 300);
    const roll = greedyRollout(world, r, ag.q);
    expect(roll.outcome).toBe('farming');
    // Farming episodes run until the time limit.
    expect(ag.endings.slice(-10).filter((e) => e === 'timeout').length).toBeGreaterThan(5);
  });

  it('tells a real loophole from a robot that has not explored enough', () => {
    const outcome = (r: Rewards) => greedyRollout(world, r, optimalQ(world, r)).outcome;
    expect(outcome(DEFAULT_REWARDS)).toBe('goal');
    // A respawning coin worth +1 is not worth circling: finishing scores more…
    expect(outcome({ ...DEFAULT_REWARDS, coinRespawns: true })).toBe('goal');
    // …but from +2 upwards, circling the coin forever really does score best.
    expect(outcome({ ...DEFAULT_REWARDS, coin: 2, coinRespawns: true })).toBe('farming');
    expect(outcome({ ...DEFAULT_REWARDS, coin: 12, coinRespawns: true })).toBe('farming');
    // A one-time coin can never be farmed, however much it is worth.
    expect(outcome({ ...DEFAULT_REWARDS, coin: 20 })).toBe('goal');
  });

  it('can get distracted by a small respawning coin, and more exploring fixes it', () => {
    const r: Rewards = { ...DEFAULT_REWARDS, coinRespawns: true };
    const timid = createAgent(world, r, { epsilon: 0.2, seed: 10 });
    train(timid, 300);
    expect(greedyRollout(world, r, timid.q).outcome).toBe('farming');
    const bold = createAgent(world, r, { epsilon: 0.5, seed: 10 });
    train(bold, 300);
    expect(greedyRollout(world, r, bold.q).outcome).toBe('goal');
  });

  it('dives into a pit when every step costs more than falling in', () => {
    const r: Rewards = { ...DEFAULT_REWARDS, goal: 0, pit: -1, step: -1 };
    const ag = createAgent(world, r, { epsilon: 0.2, seed: 10 });
    train(ag, 400);
    expect(greedyRollout(world, r, ag.q).outcome).toBe('pit');
  });

  it('ends an episode at the time limit and starts again from the start', () => {
    const ag = createAgent(world, DEFAULT_REWARDS, { epsilon: 0, seed: 1 });
    // Make "up" look best everywhere: the robot bumps the top edge until time runs out.
    for (let s = 0; s < ag.q.length / 4; s++) ag.q[s * 4] = 5;
    let last = agentStep(ag);
    for (let i = 1; i < MAX_STEPS; i++) last = agentStep(ag);
    expect(last.ended).toBe('timeout');
    expect(ag.pos).toBe(world.start);
    expect(ag.history).toHaveLength(1);
  });

  it('shows each square in the coin state the robot usually meets there', () => {
    const ag = createAgent(world, DEFAULT_REWARDS, { epsilon: 0.2, seed: 10 });
    train(ag, 300);
    expect(usualState(ag, at(1, 0))).toBe(stateOf(at(1, 0), false));
    expect(usualState(ag, at(6, 3))).toBe(stateOf(at(6, 3), true));
  });

  it('has no favourite action before learning anything', () => {
    const ag = createAgent(world, DEFAULT_REWARDS);
    expect(bestAction(ag.q, stateOf(world.start, false))).toBe(-1);
  });

  it('averages a moving window', () => {
    expect(movingAverage([2, 4, 6, 8], 2)).toEqual([2, 3, 5, 7]);
  });
});
