import { describe, expect, it } from 'vitest';
import { lineFor } from '$lib/narration-key.js';
import LINES from './lines.json';

const all = Object.values(LINES).flat() as string[];

describe("Bit's spoken lines", () => {
  it('are short, plain sentences a 7-year-old can follow', () => {
    for (const line of all) {
      expect(line.trim(), line).toBe(line);
      expect(line.split(/\s+/).length, line).toBeLessThanOrEqual(24);
      expect(line, line).toMatch(/[.!?]$/);
    }
  });

  it('never need a name or number filled in, so each can be recorded ahead of time', () => {
    for (const line of all) expect(line, line).not.toMatch(/[{}$]|undefined/);
  });

  it('builds the templated lines without the child\'s name', () => {
    expect(lineFor.greetStart(3, 'How AI Sees')).toContain('World 3');
    expect(lineFor.graduationProgress(4, 12)).toMatch(/4/);
    for (const s of [lineFor.greetStart(1, 'Hello, AI!'), lineFor.greetContinue(2, 'Robot Recipes'), lineFor.quizReady('Hello, AI!')])
      expect(s).not.toMatch(/undefined|\$\{/);
  });

  it('has three gentle reactions for a correct answer', () => {
    expect(LINES.feedbackCorrect).toHaveLength(3);
    expect(LINES.activityDone.length).toBeGreaterThanOrEqual(3);
  });
});
