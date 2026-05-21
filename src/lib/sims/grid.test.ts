import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, parseGrid, runProgram, runRover, senseAhead, shortestProgram, turn, workingRules, type Dir, type Rules, type Sense } from './grid';

const MAZE = ['######', '#B.###', '##.###', '##..G#', '######'];

describe('grid parser', () => {
  it('finds the start, the goal and the walls', () => {
    const g = parseGrid(MAZE);
    expect(g.width).toBe(6);
    expect(g.height).toBe(5);
    expect(g.start).toEqual({ x: 1, y: 1 });
    expect(g.goal).toEqual({ x: 4, y: 3 });
    expect(g.tiles[0][0]).toBe('wall');
    expect(g.tiles[1][2]).toBe('floor');
    expect(g.face).toBe('right');
  });

  it('reads a facing start and rocks, and pads short rows with walls', () => {
    const g = parseGrid(['#####', '#v.o', '#G']);
    expect(g.start).toEqual({ x: 1, y: 1 });
    expect(g.face).toBe('down');
    expect(g.tiles[1][3]).toBe('rock');
    expect(g.tiles[1][4]).toBe('wall');
    expect(g.tiles[2][2]).toBe('wall');
  });

  it('turns left and right', () => {
    expect(turn('up', 'right')).toBe('right');
    expect(turn('up', 'left')).toBe('left');
    expect(turn('left', 'left')).toBe('down');
  });
});

describe('arrow programs (Guide Bit)', () => {
  const g = parseGrid(MAZE);

  it('reaches the goal with the right blocks', () => {
    const r = runProgram(g, ['right', 'down', 'down', 'right', 'right']);
    expect(r.status).toBe('goal');
    expect(r.path.at(-1)).toEqual({ x: 4, y: 3 });
    expect(r.stoppedAt).toBe(4);
  });

  it('stops at the first block that bumps a wall and stays put', () => {
    const r = runProgram(g, ['right', 'right', 'down']);
    expect(r.status).toBe('bump');
    expect(r.stoppedAt).toBe(1);
    expect(r.path).toEqual([
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ]);
  });

  it('says when the blocks run out before the goal', () => {
    const r = runProgram(g, ['right', 'down']);
    expect(r).toMatchObject({ status: 'short', stoppedAt: 2 });
  });

  it('stops at the goal even if blocks are left over', () => {
    expect(runProgram(g, ['right', 'down', 'down', 'right', 'right', 'up', 'up']).status).toBe('goal');
  });

  it('finds the shortest program', () => {
    expect(shortestProgram(g)).toEqual(['right', 'down', 'down', 'right', 'right']);
    expect(shortestProgram(parseGrid(['#####', '#B#G#', '#####']))).toBeNull();
  });
});

describe('sense → think → act (Rover Rescue)', () => {
  const g = parseGrid(['#######', '#>...o#', '####G##', '#######']);

  it('senses what is straight ahead', () => {
    expect(senseAhead(g, { x: 1, y: 1 }, 'right')).toBe('clear');
    expect(senseAhead(g, { x: 4, y: 1 }, 'right')).toBe('rock');
    expect(senseAhead(g, { x: 4, y: 1 }, 'down')).toBe('flag');
    expect(senseAhead(g, { x: 1, y: 1 }, 'up')).toBe('rock');
  });

  it('bumps the rock when the rock rule says go', () => {
    const r = runRover(g, DEFAULT_RULES);
    expect(r.status).toBe('bump');
    expect(r.ticks.at(-1)).toMatchObject({ sense: 'rock', action: 'forward', outcome: 'bump' });
  });

  it('reaches the flag with a good turn rule, one sense–think–act tick at a time', () => {
    const r = runRover(g, { ...DEFAULT_RULES, rock: 'right' });
    expect(r.status).toBe('goal');
    expect(r.ticks.map((t) => t.outcome)).toEqual(['move', 'move', 'move', 'turn', 'goal']);
  });

  it('notices going round in circles', () => {
    expect(runRover(g, { ...DEFAULT_RULES, rock: 'left' }).status).toBe('loop');
  });

  it('stops when a rule says stop', () => {
    const r = runRover(g, { ...DEFAULT_RULES, rock: 'stop' });
    expect(r.status).toBe('stopped');
    expect(r.ticks.at(-1)?.next.pos).toEqual({ x: 4, y: 1 });
  });

  it('lists the rules that work', () => {
    const ok = workingRules(g, DEFAULT_RULES, ['rock']);
    expect(ok).toEqual([{ ...DEFAULT_RULES, rock: 'right' }]);
  });
});

// The levels written in content must be winnable, and "fix the bug" levels must really have a bug.
const bundlePath = 'content-dist/content.json';
type ActivityStep = { type: string; component?: string; props?: Record<string, any> };
const steps: { lesson: string; step: ActivityStep }[] = existsSync(bundlePath)
  ? (JSON.parse(readFileSync(bundlePath, 'utf8')).lessons as { id: string; steps: ActivityStep[] }[]).flatMap((l) => l.steps.map((s) => ({ lesson: l.id, step: s })))
  : [];
const uses = (c: string) => steps.filter(({ step }) => step.type === 'activity' && step.component === c);

describe('authored Guide Bit mazes', () => {
  for (const { lesson, step } of uses('GuideBit')) {
    (step.props?.levels ?? []).forEach((lv: { grid: string[]; program?: Dir[] }, i: number) => {
      it(`${lesson} maze ${i + 1} can be solved within the block limit`, () => {
        const g = parseGrid(lv.grid);
        const best = shortestProgram(g);
        expect(best).not.toBeNull();
        expect(best!.length).toBeLessThanOrEqual(step.props?.maxBlocks ?? 12);
        expect(runProgram(g, best!).status).toBe('goal');
      });
      if (lv.program) {
        it(`${lesson} maze ${i + 1} starts with a real bug`, () => {
          expect(runProgram(parseGrid(lv.grid), lv.program!).status).not.toBe('goal');
        });
      }
    });
  }
});

describe('authored Rover Rescue fields', () => {
  for (const { lesson, step } of uses('RoverRescue')) {
    (step.props?.levels ?? []).forEach((lv: { grid: string[]; rules?: Partial<Rules>; edit?: Sense[] }, i: number) => {
      it(`${lesson} field ${i + 1} can be won by changing the editable rules`, () => {
        const g = parseGrid(lv.grid);
        const start = { ...DEFAULT_RULES, ...lv.rules };
        expect(g.goal).not.toBeNull();
        expect(runRover(g, start).status).not.toBe('goal');
        expect(workingRules(g, start, lv.edit ?? ['rock'], { flag: ['forward', 'stop'] }).length).toBeGreaterThan(0);
      });
    });
  }
});
