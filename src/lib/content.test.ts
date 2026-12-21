// Every activity and illustration a lesson names must exist in the app.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { activityNames } from '$lib/activities';
import type { Step } from '$lib/api/types';
import { visuals } from '$lib/visuals';

const bundle = JSON.parse(readFileSync('content-dist/content.json', 'utf8')) as {
  lessons: { id: string; steps: Step[] }[];
};
const steps = bundle.lessons.flatMap((l) => l.steps.map((s) => ({ lesson: l.id, step: s })));

describe('content ↔ app', () => {
  it('has lessons', () => {
    expect(bundle.lessons.length).toBeGreaterThan(0);
  });

  it('every activity component is registered', () => {
    const missing = steps
      .filter(({ step }) => step.type === 'activity' && !activityNames.has(step.component))
      .map(({ lesson, step }) => `${lesson}: ${(step as { component: string }).component}`);
    expect(missing).toEqual([]);
  });

  it('every concept visual is registered', () => {
    const missing = steps
      .filter(({ step }) => step.type === 'concept' && step.visual && !(step.visual in visuals))
      .map(({ lesson, step }) => `${lesson}: ${(step as { visual: string }).visual}`);
    expect(missing).toEqual([]);
  });
});
