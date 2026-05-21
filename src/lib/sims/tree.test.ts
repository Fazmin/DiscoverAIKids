import { describe, expect, it } from 'vitest';
import { MAX_QUESTION_DEPTH, QUESTIONS, TRAINING, TRICKY, ask, leafLabel, nodes, predict, prune, route, score, type Tree } from './tree';

describe('decision trees (TreeBuilder)', () => {
  it('a single leaf predicts the most common class (a tie goes to the first class)', () => {
    expect(leafLabel({}, '').cls).toBe('mammal');
    expect(score({}, TRAINING).right).toBe(3);
  });

  it('three surface questions sort all 12 training cards', () => {
    let tree: Tree = {};
    tree = ask(tree, '', 'feathers');
    tree = ask(tree, 'n', 'fur');
    tree = ask(tree, 'nn', 'water');
    expect(score(tree, TRAINING)).toEqual({ right: 12, total: 12 });
    // …but the rules break on tricky animals: the whale and the crocodile "live in water", so they're fish.
    expect(predict(tree, TRICKY.find((a) => a.id === 'whale')!)).toBe('fish');
    expect(predict(tree, TRICKY.find((a) => a.id === 'crocodile')!)).toBe('fish');
    expect(score(tree, TRICKY).right).toBe(3);
  });

  it('the starting tree for the "fix it" step is perfect on training and wrong on every tricky animal', () => {
    const start: Tree = { '': 'fly', n: 'water', nn: 'fur' };
    expect(score(start, TRAINING).right).toBe(12);
    expect(score(start, TRICKY).right).toBe(0);
  });

  it('expert questions (milk, gills) get every animal right', () => {
    const expert: Tree = { '': 'milk', n: 'feathers', nn: 'gills' };
    expect(score(expert, TRAINING).right).toBe(12);
    expect(score(expert, TRICKY)).toEqual({ right: TRICKY.length, total: TRICKY.length });
  });

  it('surface questions alone can never get every tricky animal right', () => {
    // The crocodile answers every surface question exactly like a salmon, so any tree
    // built only from surface questions sends them to the same leaf.
    const croc = TRICKY.find((a) => a.id === 'crocodile')!;
    const salmon = TRAINING.find((a) => a.id === 'salmon')!;
    const surface = QUESTIONS.filter((q) => !q.expert).map((q) => q.id);
    expect(surface.every((q) => croc.traits[q] === salmon.traits[q])).toBe(true);
    expect(croc.traits.gills).not.toBe(salmon.traits.gills);
    expect(MAX_QUESTION_DEPTH).toBe(2);
  });

  it('asking again replaces a question and clears its branches; pruning makes a leaf', () => {
    let tree: Tree = { '': 'fly', n: 'water', nn: 'fur' };
    tree = ask(tree, 'n', 'scales');
    expect(tree).toEqual({ '': 'fly', n: 'scales' });
    tree = prune(tree, 'n');
    expect(tree).toEqual({ '': 'fly' });
    expect(nodes(tree)).toEqual(['', 'y', 'n']);
    expect(route(tree, TRAINING[0])).toBe('n');
  });

  it('does not ask questions below the depth limit', () => {
    const tree = ask({}, 'yyy', 'fur');
    expect(tree).toEqual({});
  });
});
