import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SCENARIOS,
  explain,
  ms,
  safeSpeedFor,
  scenario,
  sensorRange,
  simulate,
  startRun,
  stoppingDistance,
  variations,
  type Settings,
} from './drive';

const set = (o: Partial<Omit<Settings, 'sensors'>> & { sensors?: Partial<Settings['sensors']> } = {}): Settings => ({
  ...DEFAULT_SETTINGS,
  ...o,
  sensors: { ...DEFAULT_SETTINGS.sensors, ...(o.sensors ?? {}) },
});

describe('drive school physics', () => {
  it('stopping distance grows with the square of speed', () => {
    const at30 = stoppingDistance(ms(30)) - ms(30) * 0.05;
    const at60 = stoppingDistance(ms(60)) - ms(60) * 0.05;
    expect(at60 / at30).toBeCloseTo(4, 5);
    expect(stoppingDistance(ms(50))).toBeGreaterThan(14);
    expect(stoppingDistance(ms(50))).toBeLessThan(17);
  });

  it('safe speed stops within what the car can see', () => {
    for (const sight of [15, 20, 40, 80]) expect(stoppingDistance(safeSpeedFor(sight))).toBeCloseTo(sight - 3, 3);
  });

  it('fog shortens camera and lidar but not radar; night only hurts the camera', () => {
    expect(sensorRange('camera', 'fog', 60)).toBeLessThan(20);
    expect(sensorRange('lidar', 'fog', 60)).toBeLessThanOrEqual(20);
    expect(sensorRange('radar', 'fog', 60)).toBe(60);
    expect(sensorRange('camera', 'night', 60)).toBeLessThan(25);
    expect(sensorRange('lidar', 'night', 60)).toBe(60);
    expect(sensorRange('camera', 'clear', 45)).toBe(45);
  });

  it('is deterministic', () => {
    const a = simulate(scenario('surprise'), set());
    const b = simulate(scenario('surprise'), set());
    expect(a).toEqual(b);
  });

  it('casts rays for every switched-on sensor and draws them no longer than their range', () => {
    const r = startRun(scenario('fog'), set({ sensors: { lidar: true, radar: true } }));
    const sensors = new Set(r.hits.map((h) => h.sensor));
    expect([...sensors].sort()).toEqual(['camera', 'lidar', 'radar']);
    for (const h of r.hits) expect(h.d).toBeLessThanOrEqual(h.max + 1e-9);
    expect(Math.max(...r.hits.filter((h) => h.sensor === 'camera').map((h) => h.d))).toBeLessThanOrEqual(15);
  });
});

describe('drive school scenarios', () => {
  it('the starting settings pass the clear day but fail fog, night and the surprise', () => {
    const out = Object.fromEntries(SCENARIOS.map((id) => [id, simulate(scenario(id), set()).status]));
    expect(out).toEqual({ clear: 'finished', fog: 'crash', night: 'crash', surprise: 'crash' });
  });

  it('driving at 40 km/h passes every scenario with only a camera', () => {
    for (const id of SCENARIOS) {
      const r = simulate(scenario(id), set({ speed: ms(40) }));
      expect(r.status, id).toBe('finished');
      expect(r.collisions).toBe(0);
      expect(r.minGap).toBeGreaterThan(0.3);
    }
  });

  it('lidar fixes the night, but not fog at 60 km/h', () => {
    const lidar = set({ sensors: { lidar: true } });
    expect(simulate(scenario('night'), lidar).status).toBe('finished');
    expect(simulate(scenario('fog'), lidar).status).toBe('crash');
  });

  it('radar sees the broken-down car in fog but not the plastic road-works cones', () => {
    const r = simulate(scenario('fog'), set({ sensors: { radar: true } }));
    expect(r.status).toBe('crash');
    expect(r.hitKind).toBe('cones');
  });

  it('a brake distance shorter than the stopping distance crashes', () => {
    const r = simulate(scenario('clear'), set({ brake: 10, steer: 10 }));
    expect(r.status).toBe('crash');
  });

  it('braking far away but steering late leaves the car stuck', () => {
    const r = simulate(scenario('clear'), set({ brake: 60, steer: 10 }));
    expect(r.status).toBe('stuck');
    expect(r.stoppedGap!).toBeGreaterThan(10);
  });

  it('reports time, closest gap and collisions', () => {
    const r = simulate(scenario('clear'), set());
    expect(r.time).toBeGreaterThan(15);
    expect(r.time).toBeLessThan(40);
    expect(r.minGap).toBeGreaterThan(0);
    expect(r.collisions).toBe(0);
    const c = simulate(scenario('surprise'), set());
    expect(c.collisions).toBe(1);
    expect(c.minGap).toBe(0);
  });

  it('explains every outcome with numbers', () => {
    const fog = explain(simulate(scenario('fog'), set()), set(), scenario('fog'));
    expect(fog).toMatch(/15 m ahead/);
    expect(fog).toMatch(/needs \d+ m to stop/);
    const night = explain(simulate(scenario('night'), set()), set(), scenario('night'));
    expect(night).toContain('Lidar works in the dark');
    const surprise = explain(simulate(scenario('surprise'), set()), set(), scenario('surprise'));
    expect(surprise).toContain('parked cars');
    const stuck = set({ brake: 60, steer: 10 });
    expect(explain(simulate(scenario('clear'), stuck), stuck, scenario('clear'))).toContain('waited forever');
    expect(explain(simulate(scenario('clear'), set()), set(), scenario('clear'))).toMatch(/^No collisions/);
  });
});

describe('testing in simulation', () => {
  const tests = variations(12, 11);

  it('makes a varied, repeatable batch', () => {
    expect(tests).toHaveLength(12);
    expect(new Set(tests.map((t) => t.weather))).toEqual(new Set(['clear', 'fog', 'night']));
    expect(tests.filter((t) => t.surprise).length).toBeGreaterThanOrEqual(6);
    expect(variations(12, 11)).toEqual(tests);
  });

  it('the starting settings fail most test drives', () => {
    const passed = tests.filter((t) => simulate(t, set()).status === 'finished').length;
    expect(passed).toBeLessThan(4);
  });

  it('can always be passed by driving slowly', () => {
    for (const t of tests) expect(simulate(t, set({ speed: ms(30) })).status, t.id).toBe('finished');
  });

  it('smarter rules pass everything faster than just driving slowly', () => {
    const slow = tests.map((t) => simulate(t, set({ speed: ms(30) })));
    const smart = tests.map((t) => simulate(t, set({ speed: ms(60), adapt: true, careful: true, sensors: { lidar: true } })));
    expect(smart.every((r) => r.status === 'finished')).toBe(true);
    const avg = (rs: { time: number }[]) => rs.reduce((a, r) => a + r.time, 0) / rs.length;
    expect(avg(smart)).toBeLessThan(avg(slow) - 5);
  });

  it('one good result is not enough: settings that pass the four lessons can still fail a test drive', () => {
    const lidar45 = set({ speed: ms(50), sensors: { lidar: true } });
    expect(SCENARIOS.every((id) => simulate(scenario(id), lidar45).status === 'finished')).toBe(true);
    expect(tests.some((t) => simulate(t, lidar45).status !== 'finished')).toBe(true);
  });
});
