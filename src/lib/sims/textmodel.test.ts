import { describe, expect, it } from 'vitest';
import { rng } from './random';
import { END, PACKS, attentionRow, buildModel, generate, isCopied, joinTokens, nextOptions, sample, sentencesOf, tokenise, bare, wordsOf } from './textmodel';

const tm = buildModel();

describe('tiny text model (Lab 8)', () => {
  it('turns counts into probabilities that add up to 1', () => {
    const opts = nextOptions(tm, ['the'], 1, 1);
    expect(opts.length).toBeGreaterThan(5);
    expect(opts.reduce((a, o) => a + o.p, 0)).toBeCloseTo(1, 9);
    // At temperature 1 the probabilities are just the counts, shared out.
    const total = opts.reduce((a, o) => a + o.count, 0);
    for (const o of opts) expect(o.p).toBeCloseTo(o.count / total, 9);
  });

  it('sharpens at low temperature and flattens at high temperature', () => {
    // After "is", "a" is the most common next token (5 of 14 times).
    const cold = nextOptions(tm, ['is'], 0.2, 1);
    const warm = nextOptions(tm, ['is'], 1, 1);
    const hot = nextOptions(tm, ['is'], 2, 1);
    expect(warm[0]).toMatchObject({ word: 'a', count: 5 });
    expect(cold[0].p).toBeGreaterThan(0.9);
    expect(hot[0].p).toBeLessThan(warm[0].p);
    expect(hot.at(-1)!.p).toBeGreaterThan(warm.at(-1)!.p);
  });

  it('splits evenly between tied favourites, even when cold', () => {
    const cold = nextOptions(tm, ['like'], 0.1, 1);
    expect(cold).toEqual([{ word: 'to', count: 4, p: 1 }]);
    const ties = nextOptions(tm, ['a'], 0.1, 1).filter((o) => o.p > 0.01);
    expect(ties.length).toBeGreaterThan(1);
    for (const o of ties) expect(o.p).toBeCloseTo(1 / ties.length, 3);
  });

  it('uses two words of context when it has seen them', () => {
    const two = nextOptions(tm, ['a', 'whale'], 1, 2);
    expect(two.map((o) => o.word).sort()).toEqual(['is', 'lives']);
    expect(nextOptions(tm, ['zebra'], 1, 2)).toEqual([]);
  });

  it('generates the same text for the same seed and stops at a full stop', () => {
    const a = generate(tm, ['the', 'moon'], 1, 42);
    expect(generate(tm, ['the', 'moon'], 1, 42)).toEqual(a);
    expect(a.length).toBeGreaterThan(0);
    expect(a.length).toBeLessThanOrEqual(14);
    if (a.length < 14) expect(a.at(-1)).toBe(END);
  });

  it('at a very low temperature always picks the most common next token', () => {
    const outs = new Set([1, 2, 3, 4, 5].map((s) => generate(tm, ['is'], 0.1, s, 1, 1)[0]));
    expect([...outs]).toEqual(['a']);
    expect(joinTokens(['the', 'sun', 'is', 'hot', END])).toBe('the sun is hot.');
  });

  it('can stitch true sentences into new, false ones', () => {
    // "the moon goes around the" + "sun" — a sentence it never read.
    const opts = nextOptions(tm, ['around', 'the'], 1, 2).map((o) => o.word);
    expect(opts).toContain('sun');
    expect(opts).toContain('earth');
    expect(isCopied(tm, ['the', 'moon', 'goes', 'around', 'the', 'sun', END])).toBe(false);
    expect(isCopied(tm, ['the', 'earth', 'goes', 'around', 'the', 'sun', END])).toBe(true);
    expect(isCopied(tm, ['a', 'star', END])).toBe(false);
  });

  it('tokenises text into known ids and unknown words', () => {
    const t = tokenise(tm, 'The moon is purple.');
    expect(t.map((x) => x.text)).toEqual(['the', 'moon', 'is', 'purple', '.']);
    expect(t[0].id).toBe(0);
    expect(t[3].id).toBeNull();
    expect(t[4].id).not.toBeNull();
  });

  it('shifts its guesses after training on extra text (like fine-tuning)', () => {
    const before = nextOptions(tm, ['the'], 1, 1).map((o) => o.word);
    expect(before).not.toContain('captain');
    const pirate = buildModel(PACKS.pirate.text);
    const after = nextOptions(pirate, ['the'], 1, 1);
    expect(after.map((o) => o.word)).toContain('captain');
    expect(pirate.sentences).toBe(tm.sentences + PACKS.pirate.text.length);
    expect(sentencesOf('Hello there! I like maps\nand rivers?')).toEqual(['Hello there.', 'I like maps.', 'and rivers.']);
  });

  it('samples in proportion to probability', () => {
    const r = rng(3);
    const opts = [
      { word: 'a', count: 3, p: 0.75 },
      { word: 'b', count: 1, p: 0.25 },
    ];
    let a = 0;
    for (let i = 0; i < 4000; i++) if (sample(opts, r)!.word === 'a') a += 1;
    expect(a / 4000).toBeGreaterThan(0.7);
    expect(a / 4000).toBeLessThan(0.8);
    expect(sample([], r)).toBeNull();
  });
});

describe('attention rows (Lab 8)', () => {
  it('adds up to 1 and keeps the authored weights', () => {
    const row = attentionRow(6, { 1: 0.5, 4: 0.2 });
    expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(row[1]).toBe(0.5);
    expect(row[4]).toBe(0.2);
    expect(row[0]).toBeCloseTo(0.3 / 4, 9);
  });

  it('rescales weights that add up to more than 1', () => {
    const row = attentionRow(3, { 0: 1, 1: 1 });
    expect(row).toEqual([0.5, 0.5, 0]);
  });

  it('splits sentences into words and strips punctuation for matching', () => {
    expect(wordsOf('The dog, it ran.')).toEqual(['The', 'dog,', 'it', 'ran.']);
    expect(bare('ran.')).toBe('ran');
    expect(bare("didn't")).toBe("didn't");
  });
});
