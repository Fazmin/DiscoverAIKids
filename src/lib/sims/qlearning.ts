/**
 * Lab 10 "Trial & Error": tabular Q-learning on a small grid world. Pure and seeded,
 * so the same settings always learn the same way.
 *
 * A world is a list of equal-length strings:
 *   S start    G goal (ends the episode)    P pit (ends the episode)
 *   C coin     # wall                       . floor
 *
 * Rewards are paid on entering a square: every move costs `step`; entering the goal or
 * a pit adds `goal` / `pit`; entering the coin square adds `coin` if the coin is there.
 * A one-time coin disappears for the rest of the episode (so the state remembers
 * whether it was taken); a respawning coin is always there, which is the loophole:
 * with a big enough coin, circling it beats finishing.
 *
 * Q-learning: Q(s, a) ← Q(s, a) + α · (r + γ · max Q(s′, ·) − Q(s, a)), with
 * ε-greedy exploration and random tie-breaking.
 */

import { rng } from './random';

export type Square = 'floor' | 'wall' | 'pit' | 'goal' | 'coin';
export type World = { width: number; height: number; squares: Square[]; start: number };
export type Rewards = { goal: number; pit: number; coin: number; step: number; coinRespawns: boolean };
export type Outcome = 'goal' | 'pit' | 'farming' | 'stuck';

export const ACTIONS = ['up', 'right', 'down', 'left'] as const;
export type Action = (typeof ACTIONS)[number];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

export const DEFAULT_WORLD = ['S......', '.#.#P#.', '.#C....', '...#P#.', 'P.....G'];
export const DEFAULT_REWARDS: Rewards = { goal: 10, pit: -10, coin: 1, step: -0.1, coinRespawns: false };
export const ALPHA = 0.5;
export const GAMMA = 0.9;
export const MAX_STEPS = 50;

export function parseWorld(rows: string[]): World {
  const width = Math.max(1, ...rows.map((r) => r.length));
  const height = Math.max(1, rows.length);
  const squares: Square[] = [];
  let start = -1;
  for (let y = 0; y < height; y++) {
    const row = (rows[y] ?? '').padEnd(width, '#');
    for (let x = 0; x < width; x++) {
      const c = row[x];
      const i = y * width + x;
      if (c === '#') squares.push('wall');
      else if (c === 'G') squares.push('goal');
      else if (c === 'P') squares.push('pit');
      else if (c === 'C') squares.push('coin');
      else {
        if (c === 'S' && start < 0) start = i;
        squares.push('floor');
      }
    }
  }
  if (start < 0) start = Math.max(0, squares.indexOf('floor'));
  return { width, height, squares, start };
}

/** Two states per square: coin still there (0) or already taken this episode (1). */
export const stateOf = (pos: number, coinTaken: boolean) => pos * 2 + (coinTaken ? 1 : 0);

export type StepResult = { pos: number; coinTaken: boolean; reward: number; end: 'goal' | 'pit' | null; gotCoin: boolean };

/** What happens when the robot tries `action` from `pos`. Walls and edges: it stays put. */
export function move(w: World, r: Rewards, pos: number, coinTaken: boolean, action: number): StepResult {
  const x = (pos % w.width) + DX[action];
  const y = Math.floor(pos / w.width) + DY[action];
  let next = pos;
  if (x >= 0 && y >= 0 && x < w.width && y < w.height && w.squares[y * w.width + x] !== 'wall') next = y * w.width + x;
  const sq = w.squares[next];
  let reward = r.step;
  let gotCoin = false;
  let taken = coinTaken;
  if (sq === 'coin' && next !== pos && (r.coinRespawns || !coinTaken)) {
    reward += r.coin;
    gotCoin = true;
    if (!r.coinRespawns) taken = true;
  }
  if (sq === 'goal') reward += r.goal;
  if (sq === 'pit') reward += r.pit;
  return { pos: next, coinTaken: taken, reward, end: sq === 'goal' ? 'goal' : sq === 'pit' ? 'pit' : null, gotCoin };
}

export type Agent = {
  world: World;
  rewards: Rewards;
  q: Float64Array;
  /** How many times the robot has arrived in each state (for choosing what to display). */
  visits: Float64Array;
  /** How often the robot tries a random move instead of its best one (0–1). */
  epsilon: number;
  rand: () => number;
  pos: number;
  coinTaken: boolean;
  steps: number;
  total: number;
  coins: number;
  episode: number;
  /** Total reward of every finished episode. */
  history: number[];
  /** How each finished episode ended: goal, pit or timeout. */
  endings: ('goal' | 'pit' | 'timeout')[];
};

export function createAgent(world: World, rewards: Rewards, { epsilon = 0.2, seed = 10 } = {}): Agent {
  return {
    world,
    rewards: { ...rewards },
    q: new Float64Array(world.squares.length * 2 * 4),
    visits: new Float64Array(world.squares.length * 2),
    epsilon,
    rand: rng(seed),
    pos: world.start,
    coinTaken: false,
    steps: 0,
    total: 0,
    coins: 0,
    episode: 0,
    history: [],
    endings: [],
  };
}

/**
 * Which coin state to show for a square: the one the robot has met there most often
 * (squares after the coin are usually reached with the coin already taken).
 */
export const usualState = (ag: Agent, pos: number) => (ag.visits[stateOf(pos, true)] > ag.visits[stateOf(pos, false)] ? stateOf(pos, true) : stateOf(pos, false));

export const qValue = (q: Float64Array, s: number, a: number) => q[s * 4 + a];
export const bestValue = (q: Float64Array, s: number) => Math.max(q[s * 4], q[s * 4 + 1], q[s * 4 + 2], q[s * 4 + 3]);

/** The best action in state s, or −1 if every action is still worth exactly the same. */
export function bestAction(q: Float64Array, s: number): number {
  let best = 0;
  let tie = true;
  for (let a = 1; a < 4; a++) {
    if (q[s * 4 + a] !== q[s * 4]) tie = false;
    if (q[s * 4 + a] > q[s * 4 + best]) best = a;
  }
  return tie ? -1 : best;
}

function greedyRandomTie(q: Float64Array, s: number, rand: () => number): number {
  const top = bestValue(q, s);
  const ties = [0, 1, 2, 3].filter((a) => q[s * 4 + a] === top);
  return ties[Math.floor(rand() * ties.length)];
}

export type AgentStep = { action: number; reward: number; explored: boolean; from: number; to: number; gotCoin: boolean; ended: 'goal' | 'pit' | 'timeout' | null };

/** One move plus one Q-learning update. Starts a new episode when this one ends. */
export function agentStep(ag: Agent): AgentStep {
  const s = stateOf(ag.pos, ag.coinTaken);
  const explored = ag.rand() < ag.epsilon;
  const action = explored ? Math.floor(ag.rand() * 4) : greedyRandomTie(ag.q, s, ag.rand);
  const res = move(ag.world, ag.rewards, ag.pos, ag.coinTaken, action);
  const s2 = stateOf(res.pos, res.coinTaken);
  const target = res.reward + (res.end ? 0 : GAMMA * bestValue(ag.q, s2));
  ag.q[s * 4 + action] += ALPHA * (target - ag.q[s * 4 + action]);
  const from = ag.pos;
  ag.visits[s2] += 1;
  ag.pos = res.pos;
  ag.coinTaken = res.coinTaken;
  ag.steps += 1;
  ag.total += res.reward;
  if (res.gotCoin) ag.coins += 1;
  const ended = res.end ?? (ag.steps >= MAX_STEPS ? 'timeout' : null);
  if (ended) {
    ag.history.push(ag.total);
    ag.endings.push(ended);
    ag.episode += 1;
    ag.pos = ag.world.start;
    ag.coinTaken = false;
    ag.steps = 0;
    ag.total = 0;
    ag.coins = 0;
  }
  return { action, reward: res.reward, explored, from, to: res.pos, gotCoin: res.gotCoin, ended };
}

/** Plays until the current episode ends. */
export function runEpisode(ag: Agent): AgentStep {
  for (;;) {
    const st = agentStep(ag);
    if (st.ended) return st;
  }
}

export function train(ag: Agent, episodes: number) {
  for (let i = 0; i < episodes; i++) runEpisode(ag);
}

export type Rollout = { path: number[]; outcome: Outcome; coins: number; total: number };

/**
 * What the robot does if it always picks its best-known move (no exploring), from the
 * start. The world is deterministic, so visiting a state twice means it loops forever:
 * "farming" if the loop keeps collecting the coin, "stuck" otherwise.
 */
export function greedyRollout(w: World, r: Rewards, q: Float64Array, maxSteps = MAX_STEPS): Rollout {
  let pos = w.start;
  let taken = false;
  const path = [pos];
  const seen = new Map<number, number>([[stateOf(pos, taken), 0]]);
  const coinAt: number[] = [];
  let total = 0;
  for (let i = 0; i < maxSteps; i++) {
    const s = stateOf(pos, taken);
    const a = Math.max(0, bestAction(q, s));
    const res = move(w, r, pos, taken, a);
    total += res.reward;
    if (res.gotCoin) coinAt.push(path.length);
    pos = res.pos;
    taken = res.coinTaken;
    path.push(pos);
    if (res.end) return { path, outcome: res.end, coins: coinAt.length, total };
    const s2 = stateOf(pos, taken);
    const first = seen.get(s2);
    if (first !== undefined) {
      const loopCoins = coinAt.filter((k) => k > first).length;
      return { path, outcome: loopCoins > 0 ? 'farming' : 'stuck', coins: coinAt.length, total };
    }
    seen.set(s2, path.length - 1);
  }
  return { path, outcome: 'stuck', coins: coinAt.length, total };
}

/**
 * The best possible Q-values for these rewards, found by value iteration (the
 * "answer key" a perfectly explored robot would learn). Used to tell a real loophole
 * (farming truly scores best) from a robot that simply hasn't explored enough.
 */
export function optimalQ(w: World, r: Rewards, sweeps = 300): Float64Array {
  const n = w.squares.length * 2;
  const q = new Float64Array(n * 4);
  for (let k = 0; k < sweeps; k++) {
    let change = 0;
    for (let pos = 0; pos < w.squares.length; pos++) {
      const sq = w.squares[pos];
      if (sq === 'wall' || sq === 'goal' || sq === 'pit') continue;
      for (const taken of [false, true]) {
        const s = stateOf(pos, taken);
        for (let a = 0; a < 4; a++) {
          const res = move(w, r, pos, taken, a);
          const v = res.reward + (res.end ? 0 : GAMMA * bestValue(q, stateOf(res.pos, res.coinTaken)));
          change = Math.max(change, Math.abs(v - q[s * 4 + a]));
          q[s * 4 + a] = v;
        }
      }
    }
    if (change < 1e-9) break;
  }
  return q;
}

/** Fewest moves from the start to the goal, avoiding pits and walls (−1 if none). */
export function shortestPath(w: World): number {
  const dist = new Array(w.squares.length).fill(-1);
  dist[w.start] = 0;
  const queue = [w.start];
  while (queue.length) {
    const p = queue.shift()!;
    if (w.squares[p] === 'goal') return dist[p];
    for (let a = 0; a < 4; a++) {
      const x = (p % w.width) + DX[a];
      const y = Math.floor(p / w.width) + DY[a];
      if (x < 0 || y < 0 || x >= w.width || y >= w.height) continue;
      const n = y * w.width + x;
      if (dist[n] >= 0 || w.squares[n] === 'wall' || w.squares[n] === 'pit') continue;
      dist[n] = dist[p] + 1;
      queue.push(n);
    }
  }
  return -1;
}

/** Average of the last `n` values (for the chart's trend line). */
export function movingAverage(values: number[], n: number): number[] {
  const out: number[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= n) sum -= values[i - n];
    out.push(sum / Math.min(i + 1, n));
  }
  return out;
}
