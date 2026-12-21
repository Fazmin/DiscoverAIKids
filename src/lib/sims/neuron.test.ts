import { describe, expect, it } from 'vitest';
import { bestPossible, boundary, decide, output, rowsRight, sigmoid, weightedSum } from './neuron';

describe('one neuron (NeuronLab)', () => {
  it('adds up weight × input plus the bias', () => {
    expect(weightedSum({ w1: 1.5, w2: -0.5, b: 0.2 }, 1, 1)).toBeCloseTo(1.2);
    expect(output({ w1: 1, w2: 1, b: -1 }, 1, 0, 'step')).toBe(0); // exactly 0 does not fire
    expect(sigmoid(0)).toBe(0.5);
  });

  it('can be AND, OR and NAND with the right weights', () => {
    expect(rowsRight({ w1: 1, w2: 1, b: -1.5 }, 'and', 'step')).toBe(4);
    expect(rowsRight({ w1: 1, w2: 1, b: -0.5 }, 'or', 'step')).toBe(4);
    expect(rowsRight({ w1: -1, w2: -1, b: 1.5 }, 'nand', 'step')).toBe(4);
    expect(rowsRight({ w1: 2, w2: 2, b: -3 }, 'and', 'sigmoid')).toBe(4);
  });

  it('can never be XOR: the best any slider setting manages is 3 of 4 rows', () => {
    expect(bestPossible('xor', 'step')).toBe(3);
    expect(bestPossible('xor', 'sigmoid')).toBe(3);
    expect(bestPossible('and', 'step')).toBe(4);
  });

  it('draws its decision line where the weighted sum is 0', () => {
    const n = { w1: 1, w2: 1, b: -1.5 };
    const line = boundary(n)!;
    expect(weightedSum(n, line[0], line[1])).toBeCloseTo(0);
    expect(weightedSum(n, line[2], line[3])).toBeCloseTo(0);
    expect(boundary({ w1: 0, w2: 0, b: 1 })).toBeNull();
    expect(decide({ w1: 0, w2: 0, b: 1 }, 0, 0, 'step')).toBe(1);
  });
});
