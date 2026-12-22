import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardProblems, judge, type MediaCard } from './provenance';

const card: MediaCard = {
  id: 'test',
  kind: 'photo',
  art: 'hail',
  claim: 'Giant hail!',
  looks: 'Looks normal.',
  source: 'A new account.',
  credentials: 'None.',
  reports: 'The photo is from 2019.',
  answer: 'fake',
  key: ['reports'],
  hint: 'Search for it.',
  explain: 'Old photo, new story.',
};

describe('deepfake detective (Lab 9)', () => {
  it('needs a verdict and at least one piece of evidence', () => {
    expect(judge(card, null, ['looks'], ['looks'])).toEqual({ ok: false, reason: 'no-verdict' });
    expect(judge(card, 'fake', [], ['looks'])).toEqual({ ok: false, reason: 'no-evidence' });
  });

  it('gives a wrong verdict another try, naming key evidence not yet checked', () => {
    expect(judge(card, 'real', ['looks'], ['looks'])).toEqual({ ok: false, reason: 'wrong', unchecked: ['reports'] });
    expect(judge(card, 'unsure', ['reports'], ['looks', 'reports'])).toEqual({ ok: false, reason: 'wrong', unchecked: [] });
  });

  it('accepts a right verdict, and notes whether the key evidence was used', () => {
    expect(judge(card, 'fake', ['reports'], ['looks', 'reports'])).toEqual({ ok: true, strongEvidence: true });
    expect(judge(card, 'fake', ['looks'], ['looks'])).toEqual({ ok: true, strongEvidence: false });
  });

  it('spots broken cards', () => {
    expect(cardProblems([])).toHaveLength(1);
    expect(cardProblems([card])).toEqual([]);
    expect(cardProblems([{ ...card, answer: 'maybe' }])[0]).toMatch(/answer/);
    expect(cardProblems([{ ...card, key: ['vibes'] }])[0]).toMatch(/key/);
    expect(cardProblems([card, card])[0]).toMatch(/duplicate/);
  });

  it('every DeepfakeDetective step in the content has usable cards', () => {
    const bundle = JSON.parse(readFileSync('content-dist/content.json', 'utf8')) as {
      lessons: { id: string; steps: { type: string; component?: string; props?: { cards?: unknown } }[] }[];
    };
    const steps = bundle.lessons.flatMap((l) => l.steps.filter((s) => s.type === 'activity' && s.component === 'DeepfakeDetective').map((s) => ({ l: l.id, s })));
    for (const { l, s } of steps) expect(cardProblems(s.props?.cards), l).toEqual([]);
  });
});
