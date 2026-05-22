import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { oopsLine, runRecipe, type RecipeStep } from './recipe';

const SANDWICH: RecipeStep[] = [
  { id: 'bread', text: 'Take two slices of bread' },
  { id: 'open', text: 'Open the jam jar' },
  { id: 'spread', text: 'Spread jam on the bread', needs: ['open', 'bread'], oops: { open: 'jam on the jar', bread: 'jam on the table' } },
  { id: 'close', text: 'Put the slices together', needs: ['spread'], oops: 'no jam inside' },
];

describe('Sandwich Bot recipes', () => {
  it('runs the written order to the end', () => {
    expect(runRecipe(SANDWICH, ['bread', 'open', 'spread', 'close'])).toMatchObject({ status: 'done', failAt: 4, missing: [] });
  });

  it('accepts another order that keeps every step after what it needs', () => {
    expect(runRecipe(SANDWICH, ['open', 'bread', 'spread', 'close']).status).toBe('done');
  });

  it('stops at the first step that comes too early, with the matching silly line', () => {
    const r = runRecipe(SANDWICH, ['bread', 'spread', 'open', 'close']);
    expect(r).toMatchObject({ status: 'oops', failAt: 1, missing: ['open'], done: ['bread'] });
    expect(oopsLine(SANDWICH[2], r.missing)).toBe('jam on the jar');
    expect(oopsLine(SANDWICH[2], ['bread'])).toBe('jam on the table');
    expect(oopsLine(SANDWICH[3], ['spread'])).toBe('no jam inside');
    expect(oopsLine(SANDWICH[0], [])).toContain('take two slices of bread');
  });

  it('says when no step went wrong but some are missing', () => {
    expect(runRecipe(SANDWICH, ['bread', 'open', 'spread'])).toMatchObject({ status: 'short', missing: ['close'] });
  });
});

// Every authored recipe works in its written order, and a preset list really has a bug.
const bundlePath = 'content-dist/content.json';
type ActivityStep = { type: string; component?: string; props?: Record<string, any> };
const recipes = existsSync(bundlePath)
  ? (JSON.parse(readFileSync(bundlePath, 'utf8')).lessons as { id: string; steps: ActivityStep[] }[]).flatMap((l) =>
      l.steps.filter((s) => s.type === 'activity' && s.component === 'SandwichBot').map((s) => ({ lesson: l.id, props: s.props ?? {} })),
    )
  : [];

describe('authored Sandwich Bot recipes', () => {
  for (const { lesson, props } of recipes) {
    const steps: RecipeStep[] = props.steps ?? [];
    it(`${lesson}: the written order works and every "needs" names a real step`, () => {
      expect(steps.length).toBeGreaterThan(1);
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
      expect(new Set(steps.map((s) => s.text)).size).toBe(steps.length);
      for (const s of steps) for (const n of s.needs ?? []) expect(steps.some((x) => x.id === n)).toBe(true);
      expect(runRecipe(steps, steps.map((s) => s.id)).status).toBe('done');
    });
    if (props.start) {
      it(`${lesson}: the preset list starts with a bug`, () => {
        expect(runRecipe(steps, props.start).status).not.toBe('done');
      });
    }
  }
});
