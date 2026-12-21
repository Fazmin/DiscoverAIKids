import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '$lib/capstone/templates';
import { evaluate, predict, split, tokenize, topWords, train, type Example } from './textclassifier';

describe('capstone text classifier', () => {
  it('tokenizes into lowercase words without little words', () => {
    expect(tokenize("The Banana's peel, and an APPLE core!")).toEqual(['banana', 'peel', 'apple', 'core']);
    expect(tokenize('peelings boxes cans glass')).toEqual(['peel', 'box', 'can', 'glass']);
  });

  it('learns simple word patterns and says how sure it is', () => {
    const data: Example[] = [
      { text: 'banana peel', label: 'Compost' },
      { text: 'apple core', label: 'Compost' },
      { text: 'soda can', label: 'Recycle' },
      { text: 'glass jar', label: 'Recycle' },
    ];
    const m = train(data, ['Compost', 'Recycle']);
    const p = predict(m, 'a banana');
    expect(p.label).toBe('Compost');
    expect(p.probs.Compost).toBeGreaterThan(0.6);
    expect(p.known).toBe(1);
    expect(predict(m, 'empty can').label).toBe('Recycle');
    expect(topWords(m).Recycle).toContain('can');
  });

  it('splits with every label in both parts', () => {
    const t = TEMPLATES[0];
    const { trainSet, testSet } = split(t.starter, 0.25, 3);
    expect(trainSet.length + testSet.length).toBe(t.starter.length);
    for (const l of t.labels) {
      expect(testSet.some((e) => e.label === l.name)).toBe(true);
      expect(trainSet.some((e) => e.label === l.name)).toBe(true);
    }
  });

  for (const t of TEMPLATES) {
    it(`${t.title}: the fairness check finds a gap, and varied examples close it`, () => {
      const labels = t.labels.map((l) => l.name);
      const before = evaluate(train(t.starter, labels), t.challenge);
      const [a, b] = t.groups;
      const gap = before.byGroup[a].accuracy - before.byGroup[b].accuracy;
      expect(gap, `${a} vs ${b}`).toBeGreaterThanOrEqual(0.3);

      // The fix a student makes: add the second group's kinds of words to the training data.
      const fix = t.challenge.filter((e) => e.group === b).map((e) => ({ text: `${e.text} please`, label: e.label }));
      const after = evaluate(train([...t.starter, ...fix], labels), t.challenge);
      expect(after.byGroup[b].accuracy).toBeGreaterThan(before.byGroup[b].accuracy);
      expect(after.byGroup[a].accuracy).toBeGreaterThanOrEqual(before.byGroup[a].accuracy - 0.2);
    });

    it(`${t.title}: starter data gives a useful model on held-out examples`, () => {
      const labels = t.labels.map((l) => l.name);
      const { trainSet, testSet } = split(t.starter, 0.25, 7);
      const report = evaluate(train(trainSet, labels), testSet);
      expect(report.total).toBeGreaterThan(5);
      expect(report.accuracy).toBeGreaterThanOrEqual(0.5);
    });
  }
});
