import { existsSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { BODIES, COLORS, HEADS, LEGS, NAMES } from '$lib/activities/parts/monster';
import { SCENES as DENOISE_SCENES } from '$lib/sims/denoise';
import { SCENES as DETECTIVE_SCENES } from '$lib/sims/detective';
import * as ngram from '$lib/sims/ngram';
import { PAINT, PICTURES, SHAPE_SCENE } from '$lib/sims/pixels';
import { oopsLine, runRecipe } from '$lib/sims/recipe';
import * as recommend from '$lib/sims/recommend';
import { SOUND_KINDS } from '$lib/sims/waves';
import { ACTIVITIES, COPIES, SIMS, activityVariants, tier1Activities, variantsByComponent } from './variants.js';

// The content bundle is built by `npm test` (npm run content) before Vitest starts.
const bundlePath = 'content-dist/content.json';
const bundle = existsSync(bundlePath) ? JSON.parse(readFileSync(bundlePath, 'utf8')) : null;
const lines = bundle ? activityVariants(bundle) : [];
const activities: { component: string; props: any }[] = bundle ? tier1Activities(bundle) : [];
const propsOf = (c: string) => activities.filter((a) => a.component === c).map((a) => a.props);

describe.runIf(bundle)("every form of Bit's replies in the Explorer activities", () => {
  it('has a function for every Tier 1 activity', () => {
    for (const { component } of activities) expect(ACTIVITIES, component).toHaveProperty(component);
  });

  it('fills in every template', () => {
    expect(lines.length).toBeGreaterThan(300);
    for (const line of lines) {
      expect(line, line).not.toMatch(/undefined|NaN|\[object|\$\{|null/);
      expect(line, line).toMatch(/[.!?]["”]?$/);
    }
  });

  it('includes lines a UI tour heard without a recording', () => {
    const byComponent = variantsByComponent(bundle);
    const guide = byComponent.get('GuideBit') ?? [];
    for (const l of ["Down! That's block 1.", "Right! That's block 5.", "Up! That's block 6.", 'Oops! Block 4 bumps me into a wall. Tap it to take it out.', 'You fixed the bug! I reached the star.', 'Here I go!'])
      expect(guide).toContain(l);
    const sandwich = byComponent.get('SandwichBot') ?? [];
    for (const l of ['Step 1: Two slices of bread. Done!', 'Step 2: Twist, twist. The jar is open!', 'Step 4: Whirr! Blend, blend, blend!', 'Ta-da! Jam sandwich! I followed your steps exactly.', 'Ta-da! Banana smoothie! I followed your steps exactly.'])
      expect(sandwich).toContain(l);
    for (const l of ['Is it a tomato?', "It's a turtle!", 'I saw “the” after the start 15 times. What next?', 'Look! Now 3 of 5 shows are cooking shows.', 'You found 11 corners! Edges and corners help AI spot shapes.'])
      expect(lines).toContain(l);
  });
});

describe('the copies in variants.js', () => {
  it('match the sim data they were copied from', () => {
    expect(COPIES.STORY_SENTENCES).toEqual(ngram.STORY_SENTENCES);
    expect(COPIES.PICTURE_LABELS).toEqual(Object.fromEntries(Object.entries(PICTURES).map(([k, p]) => [k, p.label])));
    expect(COPIES.PAINT_NAMES).toEqual(PAINT.map((p) => p.name));
    expect(COPIES.SHAPE_SCENE_SHAPES).toEqual(SHAPE_SCENE.shapes);
    expect(COPIES.SOUND_KINDS).toEqual(SOUND_KINDS);
    expect(COPIES.DENOISE_SCENES).toEqual(DENOISE_SCENES);
    const part = ({ id, label, from }: { id: string; label: string; from: string }) => ({ id, label, from });
    expect(COPIES.MONSTER).toEqual({ HEADS: HEADS.map(part), BODIES: BODIES.map(part), LEGS: LEGS.map(part), COLORS: COLORS.map(({ id, label }) => ({ id, label })), NAMES });
    expect(COPIES.DETECTIVE_SCENES).toEqual(DETECTIVE_SCENES.map(({ id, title, right, spots }) => ({ id, title, right, spots: spots.map(({ id, clue, say }) => ({ id, clue, say })) })));
    expect(COPIES.RECOMMEND.TAGS).toEqual(Object.fromEntries(Object.entries(recommend.TAGS).map(([k, t]) => [k, { word: t.word }])));
    expect(COPIES.RECOMMEND.KINDS).toEqual(recommend.KINDS);
    for (const k of recommend.KINDS) expect(recommend.CATALOG.filter((s) => s.tags[0] === k)).toHaveLength(COPIES.RECOMMEND.PER_KIND);
  });

  it.runIf(bundle)('work like the sim functions they were copied from', () => {
    // Sandwich Bot: every order of every recipe's cards.
    for (const props of propsOf('SandwichBot')) {
      const ids: string[] = props.steps.map((s: any) => s.id);
      const orders = (list: string[]): string[][] => [list, ...ids.filter((id) => !list.includes(id)).flatMap((id) => orders([...list, id]))];
      for (const order of orders([])) {
        const mine = SIMS.recipe.runRecipe(props.steps, order);
        expect(mine).toEqual(runRecipe(props.steps, order));
        if (mine.status === 'oops') {
          const step = props.steps.find((s: any) => s.id === order[mine.failAt]);
          expect(SIMS.recipe.oopsLine(step, mine.missing)).toBe(oopsLine(step, mine.missing));
        }
      }
    }
    // Next-Word Story: what comes after every part of every sentence, by one word and by two.
    const real = ngram.train();
    const copy = SIMS.ngram.train();
    for (const words of real.sentences)
      for (let i = 0; i <= words.length; i++)
        for (const order of [1, 2] as const) {
          const before = words.slice(0, i);
          expect(SIMS.ngram.followers(copy, before, order)).toEqual(ngram.followers(real, before, order));
          expect(SIMS.ngram.contextUsed(copy, before, order)).toEqual(ngram.contextUsed(real, before, order));
          expect(SIMS.ngram.countAfter(copy, before, 'the', order)).toBe(ngram.countAfter(real, before, 'the', order));
        }
    // Be the Recommender: Bit's line for every friend and show, and the first shelf.
    for (const props of propsOf('BeTheRecommender')) {
      for (const f of props.friends ?? [])
        for (const s of [...(props.shelf ?? []), ...recommend.CATALOG]) {
          expect(SIMS.recommend.feedback(f.name, SIMS.recommend.rate(f.liked, s), s)).toBe(recommend.feedback(f.name, recommend.rate(f.liked, s), s));
        }
      if (props.mode === 'bubble') {
        for (const seed of [props.seed, 1, 2, 3, 99])
          expect(SIMS.recommend.firstShelfKinds(props.size, seed)).toEqual(recommend.bubbleShelf([], props.size, seed).map((s) => s.tags[0]));
      }
    }
  });
});

// Sentences in the activities that variants.js doesn't list: Innovator wording, labels shown
// outside Bit's reply, a line no authored level can reach, and replies left out on purpose.
const NOT_LISTED: Record<string, string[]> = {
  SortGame: ['Select a card, then choose where it belongs. You can also drag.', 'All sorted. Nicely reasoned.', 'Not quite. Think about how it works, then try again.'],
  FruitSorter: ["I don't know yet!", 'Very sure!', 'All correct: the examples covered every kind of fruit.'],
  ConfidenceZoom: ['Very sure!'],
  RoverRescue: ['Hmm, try changing one rule at a time.'],
};

/** The fixed parts of every string and template literal in some code (a template's parts sit around its ${…}). */
function literals(code: string): string[][] {
  const file = ts.createSourceFile('code.ts', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const found: string[][] = [];
  const visit = (n: ts.Node) => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) found.push([n.text]);
    else if (ts.isTemplateExpression(n)) found.push([n.head.text, ...n.templateSpans.map((s) => s.literal.text)]);
    ts.forEachChild(n, visit);
  };
  visit(file);
  return found;
}

describe("Bit's wording in the activities", () => {
  const known = literals(readFileSync('src/lib/voice/variants.js', 'utf8')).flat().join('\n');

  // Fails when an activity's reply changes, or a new one appears, and variants.js wasn't updated.
  for (const component of Object.keys(ACTIVITIES)) {
    it(`${component} is mirrored in variants.js`, () => {
      const src = readFileSync(`src/lib/activities/${component}.svelte`, 'utf8');
      const script = src.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '';
      const texts = literals(script).map((parts) => ({ parts, text: parts.join('${…}') }));
      const missing: string[] = [];
      for (const { parts, text } of texts) {
        const sentence = /\s/.test(text) && /^[A-Z“"$]/.test(text) && /[.!?]/.test(text);
        if (!sentence || NOT_LISTED[component]?.includes(text)) continue;
        if (parts.some((part) => part.trim().length >= 4 && !known.includes(part))) missing.push(text);
      }
      expect(missing, `update ${component} in src/lib/voice/variants.js`).toEqual([]);
      for (const text of NOT_LISTED[component] ?? []) expect(texts.map((t) => t.text), `NOT_LISTED is out of date for ${component}`).toContain(text);
    });
  }
});
