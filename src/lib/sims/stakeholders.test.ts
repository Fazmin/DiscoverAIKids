import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answeredCount, answersFor, bestPerOption, plansAnsweringEveryone, type Scenario } from './stakeholders';

const tiny: Scenario = {
  stakeholders: [
    { id: 'a', role: 'A', icon: '', says: '', concern: '' },
    { id: 'b', role: 'B', icon: '', says: '', concern: '' },
  ],
  options: [
    { text: 'Do it', helps: ['a'] },
    { text: 'Do nothing', helps: ['b'], conditions: false },
  ],
  conditions: [{ text: 'Safeguard', helps: ['b'] }],
  maxConditions: 1,
};

describe('stakeholder plans', () => {
  it('a plan answers a concern through its option or its conditions', () => {
    expect(answersFor(tiny, 'a', 0, [])).toEqual(['Do it']);
    expect(answersFor(tiny, 'b', 0, [0])).toEqual(['Safeguard']);
    expect(answeredCount(tiny, 0, [0])).toBe(2);
    expect(answeredCount(tiny, null, [0])).toBe(0);
  });

  it('ignores conditions on an option that has nothing to attach them to', () => {
    expect(answersFor(tiny, 'b', 1, [0])).toEqual(['Do nothing']);
    expect(answeredCount(tiny, 1, [0])).toBe(1);
  });

  it('finds every option that can answer everyone', () => {
    expect(plansAnsweringEveryone(tiny)).toEqual([{ option: 0, conditions: [0] }]);
    expect(bestPerOption(tiny)).toEqual([2, 1]);
  });
});

// Every authored role-play must have no single right answer, and trade-offs.
const bundle = JSON.parse(readFileSync('content-dist/content.json', 'utf8')) as {
  lessons: { id: string; steps: { type: string; component?: string; title?: string; props?: Scenario }[] }[];
};
const scenarios = bundle.lessons
  .flatMap((l) => l.steps.map((s) => ({ lesson: l.id, s })))
  .filter(({ s }) => s.type === 'activity' && s.component === 'StakeholderCards')
  .map(({ lesson, s }) => [`${lesson} ${s.title}`, s.props!] as const);

describe('StakeholderCards content', () => {
  it('is used somewhere', () => {
    expect(scenarios.length).toBeGreaterThan(0);
  });

  it.each(scenarios)('%s: fair to every voice, with more than one good plan', (_, sc) => {
    const ids = new Set(sc.stakeholders.map((v) => v.id));
    expect(ids.size).toBe(sc.stakeholders.length);
    expect(sc.stakeholders.length).toBe(6);
    for (const part of [...sc.options, ...sc.conditions]) for (const h of part.helps ?? []) expect(ids.has(h), h).toBe(true);
    // Every voice can be answered, in at least two different ways.
    for (const v of sc.stakeholders) {
      const ways = [...sc.options, ...sc.conditions].filter((p) => p.helps?.includes(v.id)).length;
      expect(ways, v.id).toBeGreaterThanOrEqual(2);
    }
    // At least two different recommendations can answer everyone…
    expect(plansAnsweringEveryone(sc).length).toBeGreaterThanOrEqual(2);
    // …and at least one can't, so the choice involves real trade-offs.
    expect(bestPerOption(sc).some((n) => n < sc.stakeholders.length)).toBe(true);
  });
});
