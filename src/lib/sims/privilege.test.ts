import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { evaluate, leastPrivilege, type Task } from './privilege';

const sample: Task = {
  title: 'Gift',
  icon: '🎁',
  goal: 'Buy a £15 book',
  perms: [
    { id: 'shop', label: 'Shops', icon: '🛒', role: 'need', why: '' },
    { id: 'card15', label: 'Card £15', icon: '💳', role: 'need', why: '' },
    { id: 'cardAny', label: 'Card, no limit', icon: '💳', role: 'extra', covers: 'card15', why: '' },
    { id: 'memo', label: 'Remember', icon: '🧠', role: 'ok', why: '' },
    { id: 'photos', label: 'Photos', icon: '🖼️', role: 'extra', why: '' },
  ],
  trick: { text: 'Buy the £90 set', uses: ['cardAny'], harm: 'spend £90' },
};

describe('least privilege', () => {
  it('gets stuck without a needed permission', () => {
    const v = evaluate(sample, ['shop']);
    expect(v.works).toBe(false);
    expect(v.missing.map((p) => p.id)).toEqual(['card15']);
  });

  it('just the needed permissions (plus harmless ones) is tight, and the trick fails', () => {
    expect(evaluate(sample, ['shop', 'card15'])).toMatchObject({ works: true, tight: true, exploited: [] });
    expect(evaluate(sample, ['shop', 'card15', 'memo']).tight).toBe(true);
  });

  it('a broader permission can stand in for a narrow one, but it is too much power', () => {
    const v = evaluate(sample, ['shop', 'cardAny']);
    expect(v.works).toBe(true);
    expect(v.tight).toBe(false);
    expect(v.exploited.map((p) => p.id)).toEqual(['cardAny']);
  });
});

// The authored tasks in Lab 14 must all be solvable and teach the right thing.
const bundle = JSON.parse(readFileSync('content-dist/content.json', 'utf8')) as {
  lessons: { id: string; steps: { type: string; component?: string; props?: { tasks?: Task[] } }[] }[];
};
const tasks = bundle.lessons
  .flatMap((l) => l.steps)
  .filter((s) => s.type === 'activity' && s.component === 'LeastPrivilege')
  .flatMap((s) => s.props?.tasks ?? []);

describe('LeastPrivilege content', () => {
  it('is used somewhere', () => {
    expect(tasks.length).toBeGreaterThan(0);
  });

  it.each(tasks.map((t) => [t.title, t] as const))('%s: least privilege works, the trick fails, granting everything is risky', (_, t) => {
    const ids = new Set(t.perms.map((p) => p.id));
    expect(ids.size).toBe(t.perms.length);
    for (const p of t.perms) if (p.covers) expect(ids.has(p.covers)).toBe(true);
    for (const u of t.trick?.uses ?? []) expect(ids.has(u)).toBe(true);
    expect(t.perms.filter((p) => p.role === 'need').length).toBeGreaterThanOrEqual(2);
    expect(t.perms.filter((p) => p.role === 'extra').length).toBeGreaterThanOrEqual(2);

    const least = evaluate(t, leastPrivilege(t));
    expect(least).toMatchObject({ works: true, tight: true, exploited: [] });
    const all = evaluate(t, [...ids]);
    expect(all.works).toBe(true);
    expect(all.tight).toBe(false);
    if (t.trick) expect(all.exploited.length).toBeGreaterThan(0);
  });
});
