import { describe, expect, it } from 'vitest';
import { accuracy, forward, initNet, loss, makeDataset, trainEpoch, trainUntil } from './mlp';

describe('mini neural network (MiniNetwork)', () => {
  it('is seeded: the same seed gives the same data and the same starting weights', () => {
    expect(makeDataset('xor')).toEqual(makeDataset('xor'));
    expect(initNet(6, 1)).toEqual(initNet(6, 1));
    expect(makeDataset('circle').every((p) => Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1)).toBe(true);
  });

  it('learns XOR above 95% within 300 epochs (seed 1, 6 hidden neurons)', () => {
    const data = makeDataset('xor');
    const net = initNet(6, 1);
    expect(accuracy(net, data)).toBeLessThan(0.8);
    const used = trainUntil(net, data, 0.5, 0.96, 300);
    expect(used).toBeLessThan(300);
    expect(accuracy(net, data)).toBeGreaterThan(0.95);
  });

  it('training lowers the loss', () => {
    const data = makeDataset('circle');
    const net = initNet(6, 1);
    const before = loss(net, data);
    for (let i = 0; i < 400; i++) trainEpoch(net, data, 0.5);
    expect(loss(net, data)).toBeLessThan(before * 0.5);
    expect(net.epochs).toBe(400);
    expect(net.mults).toBe(400 * data.length * 9 * 6);
  });

  it('needs enough hidden neurons to wrap around the circle', () => {
    const data = makeDataset('circle');
    const fit = (h: number) => {
      const net = initNet(h, 1);
      trainUntil(net, data, 0.5, 1.01, 1500);
      return accuracy(net, data);
    };
    expect(fit(1)).toBeLessThan(0.8);
    expect(fit(2)).toBeLessThan(0.93);
    expect(fit(3)).toBeGreaterThan(0.95);
    expect(fit(6)).toBeGreaterThan(0.95);
  });

  it('one hidden neuron cannot learn XOR (it is just one line)', () => {
    const data = makeDataset('xor');
    const net = initNet(1, 1);
    trainUntil(net, data, 0.5, 1.01, 1500);
    expect(accuracy(net, data)).toBeLessThan(0.8);
  });

  it('outputs a probability between 0 and 1', () => {
    const net = initNet(6, 1);
    for (const [x, y] of [[0, 0], [1, 1], [-1, 0.5]]) {
      const o = forward(net, x, y);
      expect(o).toBeGreaterThan(0);
      expect(o).toBeLessThan(1);
    }
  });
});
