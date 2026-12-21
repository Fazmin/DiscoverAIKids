import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rankRoles, rolesFor, suggestedSkills, tally, type Interest, type QuestCard } from './careers';

const ids = ['a', 'b', 'c'];
const cards: QuestCard[] = [
  { scene: '1', choices: [{ text: 'x', role: 'a' }, { text: 'y', role: 'b' }] },
  { scene: '2', choices: [{ text: 'x', role: 'b' }, { text: 'y', role: 'c' }] },
  { scene: '3', choices: [{ text: 'x', role: 'c' }, { text: 'y', role: 'a' }] },
];

describe('career quest', () => {
  it('counts one point per card for the chosen role', () => {
    expect(tally(cards, [0, 0, 1], ids)).toEqual({ a: 2, b: 1, c: 0 });
    expect(tally(cards, [null, null, null], ids)).toEqual({ a: 0, b: 0, c: 0 });
  });

  it('ranks roles by points, breaking ties by the first card they were chosen on', () => {
    expect(rankRoles(cards, [0, 0, 1], ids)).toEqual([
      { id: 'a', points: 2 },
      { id: 'b', points: 1 },
    ]);
    expect(rankRoles(cards, [1, 1, 1], ids).map((r) => r.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('skill map', () => {
  const interests: Interest[] = [
    { id: 'build', text: 'Building', skills: ['maths', 'coding'], roles: ['Robotics engineer', 'ML engineer'] },
    { id: 'games', text: 'Games', skills: ['coding'], roles: ['ML engineer', 'Data scientist'] },
  ];

  it('suggests the skills linked to chosen interests, plus one for everyone', () => {
    expect([...suggestedSkills(interests, ['games'], 'ai')].sort()).toEqual(['ai', 'coding']);
    expect([...suggestedSkills(interests, [], 'ai')]).toEqual(['ai']);
  });

  it('lists roles to explore without repeats, in the order interests were chosen', () => {
    expect(rolesFor(interests, ['games', 'build'])).toEqual(['ML engineer', 'Data scientist', 'Robotics engineer']);
  });
});

describe('Lab 16 content', () => {
  const bundle = JSON.parse(readFileSync('content-dist/content.json', 'utf8'));
  const step = (component: string) =>
    bundle.lessons.flatMap((l: { steps: { type: string; component?: string; props?: any }[] }) => l.steps).find((s: { component?: string }) => s.component === component);

  it('Career Quest: every choice names a real role, and every role can be matched', () => {
    const s = step('CareerQuest');
    if (!s) return; // Lab 16 not in this build
    const roleIds = s.props.roles.map((r: { id: string }) => r.id);
    const used = new Set<string>();
    for (const c of s.props.cards as QuestCard[]) for (const ch of c.choices) {
      expect(roleIds).toContain(ch.role);
      used.add(ch.role);
    }
    expect([...used].sort()).toEqual([...roleIds].sort());
  });

  it('Skill Map: interests point at real skills, and every skill has first steps', () => {
    const s = step('SkillMap');
    if (!s) return;
    const skillIds = s.props.skills.map((x: { id: string }) => x.id);
    for (const i of s.props.interests as Interest[]) for (const k of i.skills) expect(skillIds).toContain(k);
    for (const k of s.props.skills) expect(k.steps.length).toBeGreaterThanOrEqual(2);
    expect(skillIds).toContain(s.props.everyone);
    expect(skillIds.length).toBeGreaterThanOrEqual(s.props.minSkills);
  });
});
