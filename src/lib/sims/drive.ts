/**
 * Drive School (Lab 11): a 2-D, top-down self-driving car on a straight two-lane road.
 * Pure and deterministic, so every run with the same settings plays out the same way.
 *
 * Units are metres, seconds and m/s. x runs along the road (the car drives towards +x);
 * y runs across it: lane 0 is y 0–3.5, lane 1 is y 3.5–7, parked cars sit below y = 0.
 *
 * Each tick the car runs the classic robot loop:
 *   sense  cast rays from the front bumper for each switched-on sensor; a ray stops at
 *          the first thing that sensor can see, within its range for the weather
 *   plan   brake if anything in the car's path is closer than the brake distance;
 *          change lanes if something still is closer than the steer-away distance and
 *          the other lane looks clear (never for things that are moving across)
 *   act    speed up or slow down, and slide towards the chosen lane
 *
 * It is a teaching model, not a real controller: the car slides sideways a little even
 * when nearly stopped, traffic only goes one way, and the rays only look forwards.
 */

import { rng } from './random';

export type Sensor = 'camera' | 'lidar' | 'radar';
export type Weather = 'clear' | 'fog' | 'night';
export type Kind = 'car' | 'cones' | 'ball' | 'person' | 'parked' | 'kerb';
export type ScenarioId = 'clear' | 'fog' | 'night' | 'surprise';

export type Settings = {
  /** Target speed, m/s. */
  speed: number;
  /** How far the sensors are built to reach, m (weather can shorten it). */
  range: number;
  /** Brake hard when something in the path is closer than this, m. */
  brake: number;
  /** Change lanes when something in the lane is closer than this, m. */
  steer: number;
  sensors: Record<Sensor, boolean>;
  /** Rule: never drive faster than the car can stop within what its sensors can see. */
  adapt?: boolean;
  /** Rule: slow to CAREFUL_SPEED while passing parked cars (someone could step out). */
  careful?: boolean;
};

export type Obstacle = {
  id: number;
  kind: Kind;
  /** Lower corner, length along the road and width across it. */
  x: number;
  y: number;
  len: number;
  wid: number;
  /** Speed across the road once moving, m/s. */
  vy?: number;
  /** Starts moving `delay` seconds after the car's front bumper passes this x. */
  trigger?: number;
  delay?: number;
};

export type Scenario = { id: string; weather: Weather; obstacles: Obstacle[]; finish: number; surprise: boolean };

// ---------------------------------------------------------------- the road and the car

export const LANE = 3.5;
export const ROAD_TOP = 2 * LANE;
export const CAR_LEN = 4.5;
export const CAR_WID = 1.8;
export const DT = 0.05;
/** Hard braking on a dry road, m/s² (about what road-safety stopping tables assume). */
export const DECEL = 6.5;
export const ACCEL = 2.5;
const LATERAL = 1.0;
/** Half the width of the strip the car will drive through, with a safety margin. */
const CORRIDOR = CAR_WID / 2 + 0.45;
const STUCK_AFTER = 12;
const MAX_TIME = 120;

export const laneCentre = (lane: number) => LANE / 2 + lane * LANE;
export const kmh = (ms: number) => ms * 3.6;
export const ms = (kmhValue: number) => kmhValue / 3.6;

/** Metres to stop from `v` m/s with full braking (plus one tick of reaction). */
export const stoppingDistance = (v: number) => v * DT + (v * v) / (2 * DECEL);

export const SENSOR_INFO: Record<Sensor, { name: string; angles: number[]; cap: Record<Weather, number>; sees: Kind[] }> = {
  // Cameras see colour and shape, but need light and clear air.
  camera: { name: 'Camera', angles: [-40, -28, -18, -10, -5, -2, 0, 2, 5, 10, 18, 28, 40], cap: { clear: 100, fog: 15, night: 20 }, sees: ['car', 'cones', 'ball', 'person', 'parked', 'kerb'] },
  // Lidar sends its own laser light, so darkness doesn't matter; fog scatters it.
  lidar: { name: 'Lidar', angles: [-60, -45, -32, -22, -14, -8, -4, -1.5, 0, 1.5, 4, 8, 14, 22, 32, 45, 60], cap: { clear: 100, fog: 20, night: 100 }, sees: ['car', 'cones', 'ball', 'person', 'parked', 'kerb'] },
  // Radar's radio waves go through fog and dark, but small plastic or soft things give weak echoes.
  radar: { name: 'Radar', angles: [-9, -6, -3, 0, 3, 6, 9], cap: { clear: 100, fog: 100, night: 100 }, sees: ['car', 'parked'] },
};
export const SENSORS: Sensor[] = ['camera', 'lidar', 'radar'];

/** How far one sensor reaches in this weather with these settings. */
export const sensorRange = (s: Sensor, weather: Weather, range: number) => Math.min(range, SENSOR_INFO[s].cap[weather]);

/** How far ahead the car can see things of every kind (camera or lidar), m. */
export function sightRange(settings: Settings, weather: Weather): number {
  let best = 0;
  for (const s of ['camera', 'lidar'] as const) if (settings.sensors[s]) best = Math.max(best, sensorRange(s, weather, settings.range));
  return best;
}

/** The fastest speed that can still stop within `sight` metres (with a 3 m margin). */
export function safeSpeedFor(sight: number): number {
  const d = Math.max(0, sight - 3);
  // Solve v·DT + v²/(2·DECEL) = d for v.
  const a = 1 / (2 * DECEL);
  return (-DT + Math.sqrt(DT * DT + 4 * a * d)) / (2 * a);
}

/** The "careful near parked cars" speed: 30 km/h. */
export const CAREFUL_SPEED = 30 / 3.6;

export const DEFAULT_SETTINGS: Settings = {
  speed: ms(60),
  range: 60,
  brake: 25,
  steer: 35,
  sensors: { camera: true, lidar: false, radar: false },
  adapt: false,
  careful: false,
};

// ---------------------------------------------------------------- scenarios

type CourseSpec = {
  weather: Weather;
  /** x of the broken-down car in lane 0. */
  stalled: number;
  /** x where road works close lane 1. */
  works: number;
  /** A row of parked cars along the kerb, from..to. */
  parked: [number, number];
  /** A ball, then a person fetching it, come out from a gap between the parked cars. */
  surprise?: { at: number; trigger: number; ballSpeed: number; personDelay: number; personSpeed: number };
  finish?: number;
};

export function buildCourse(id: string, spec: CourseSpec): Scenario {
  const obstacles: Obstacle[] = [];
  let n = 0;
  const add = (o: Omit<Obstacle, 'id'>) => obstacles.push({ id: n++, ...o });
  const finish = spec.finish ?? Math.max(290, (spec.surprise?.at ?? 0) + 50, spec.works + 80, spec.parked[1] + 15);
  const end = finish + 80;
  // Kerbs on both sides: scenery the rays can hit.
  add({ kind: 'kerb', x: -40, y: -3, len: end + 40, wid: 0.4 });
  add({ kind: 'kerb', x: -40, y: ROAD_TOP + 0.3, len: end + 40, wid: 0.4 });
  // Parked cars along the kerb, with a gap where the surprise (if any) comes out.
  const gap = spec.surprise?.at ?? -100;
  for (let x = spec.parked[0]; x < spec.parked[1]; x += 6.2) {
    if (x > gap - 5 && x < gap + 1.5) continue;
    add({ kind: 'parked', x, y: -2.3, len: 4.4, wid: 1.8 });
  }
  add({ kind: 'car', x: spec.stalled, y: laneCentre(0) - CAR_WID / 2, len: CAR_LEN, wid: CAR_WID });
  add({ kind: 'cones', x: spec.works, y: LANE + 0.15, len: 18, wid: LANE - 0.3 });
  if (spec.surprise) {
    const s = spec.surprise;
    add({ kind: 'ball', x: s.at, y: -0.9, len: 0.45, wid: 0.45, vy: s.ballSpeed, trigger: s.at - s.trigger, delay: 0 });
    add({ kind: 'person', x: s.at + 0.6, y: -1.4, len: 0.5, wid: 0.5, vy: s.personSpeed, trigger: s.at - s.trigger, delay: s.personDelay });
  }
  return { id, weather: spec.weather, obstacles, finish, surprise: !!spec.surprise };
}

const BASE = { stalled: 90, works: 180, parked: [200, 275] as [number, number] };
const SURPRISE = { at: 240, trigger: 20, ballSpeed: 4, personDelay: 0.25, personSpeed: 1.5 };

export const SCENARIOS: ScenarioId[] = ['clear', 'fog', 'night', 'surprise'];
export const SCENARIO_INFO: Record<ScenarioId, { name: string; emoji: string; text: string }> = {
  clear: { name: 'Clear day', emoji: '☀️', text: 'Good light, clear air.' },
  fog: { name: 'Fog', emoji: '🌫️', text: 'Fog shortens what cameras and lidar can see.' },
  night: { name: 'Night', emoji: '🌙', text: 'The camera only sees as far as the headlights; lidar brings its own light.' },
  surprise: { name: 'Surprise', emoji: '⚽', text: 'Something may come out from between the parked cars.' },
};

export function scenario(id: ScenarioId): Scenario {
  if (id === 'surprise') return buildCourse(id, { weather: 'clear', ...BASE, surprise: SURPRISE });
  return buildCourse(id, { weather: id, ...BASE });
}

/**
 * A seeded batch of test drives for "testing in simulation": every weather, with the
 * broken-down car, road works and surprises in different places and at different times.
 */
export function variations(count = 12, seed = 11): Scenario[] {
  const rand = rng(seed);
  const between = (lo: number, hi: number) => lo + (hi - lo) * rand();
  const weathers: Weather[] = ['clear', 'fog', 'night'];
  return Array.from({ length: count }, (_, i) => {
    const weather = weathers[i % 3];
    const stalled = Math.round(between(60, 120));
    const works = Math.round(stalled + between(80, 110));
    const hasSurprise = i % 4 !== 0;
    const at = Math.round(works + between(45, 70));
    const surprise = hasSurprise
      ? {
          at,
          trigger: Math.round(between(18, 26)),
          ballSpeed: Math.round(between(3, 5) * 10) / 10,
          personDelay: Math.round(between(0.1, 0.5) * 10) / 10,
          personSpeed: Math.round(between(1.2, 1.8) * 10) / 10,
        }
      : undefined;
    const parked: [number, number] = [at - 45, at + 30];
    return buildCourse(`test-${i + 1}`, { weather, stalled, works, parked, surprise });
  });
}

// ---------------------------------------------------------------- one run

export type Hit = { sensor: Sensor; angle: number; x: number; y: number; d: number; max: number; id: number | null; kind: Kind | null };
export type Status = 'running' | 'finished' | 'crash' | 'stuck';

export type Report = {
  status: Status;
  time: number;
  /** Closest gap to anything that matters (not parked cars or kerbs), m. */
  minGap: number;
  collisions: number;
  hitKind: Kind | null;
  /** For a crash: how far ahead the car first noticed the thing it hit (null if never), and how fast it was going then. */
  seenAt: number | null;
  speedWhenSeen: number;
  maxSpeed: number;
  /** For a stuck car: how far it stopped from the thing in front. */
  stoppedGap: number | null;
};

export type CarState = { x: number; y: number; v: number; lane: number; heading: number };

export type Run = {
  scenario: Scenario;
  settings: Settings;
  time: number;
  car: CarState;
  /** Positions of everything right now (moving things move). */
  obstacles: Obstacle[];
  hits: Hit[];
  /** What the plan step decided this tick. */
  braking: boolean;
  changing: boolean;
  status: Status;
  report: Report;
  /** One step of DT seconds. Does nothing once the run has ended. */
  step(): void;
  /** Steps until the run ends (or `maxTicks` steps). Returns true when ended. */
  advance(maxTicks: number): boolean;
};

function rayBox(ox: number, oy: number, dx: number, dy: number, o: Obstacle, max: number): number | null {
  let t0 = 0;
  let t1 = max;
  const slabs: [number, number, number, number][] = [
    [ox, dx, o.x, o.x + o.len],
    [oy, dy, o.y, o.y + o.wid],
  ];
  for (const [p, d, lo, hi] of slabs) {
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return null;
      continue;
    }
    let a = (lo - p) / d;
    let b = (hi - p) / d;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return null;
  }
  return t0;
}

function boxGap(ax: number, ay: number, al: number, aw: number, o: Obstacle): number {
  const gx = Math.max(0, o.x - (ax + al), ax - (o.x + o.len));
  const gy = Math.max(0, o.y - (ay + aw), ay - (o.y + o.wid));
  return Math.hypot(gx, gy);
}

const matters = (k: Kind) => k !== 'parked' && k !== 'kerb';

export function startRun(sc: Scenario, settings: Settings): Run {
  const obstacles = sc.obstacles.map((o) => ({ ...o }));
  const startedAt = new Map<number, number>();
  const firstSeen = new Map<number, { d: number; v: number; t: number }>();
  let stillFor = 0;
  let stoppedGap: number | null = null;

  /** The speed the rules allow right now. */
  function speedCap(hits: Hit[], fx: number) {
    let cap = settings.speed;
    if (settings.adapt) cap = Math.min(cap, safeSpeedFor(sightRange(settings, sc.weather)));
    if (settings.careful && hits.some((h) => h.kind === 'parked' && h.x - fx < 25 && h.x - fx > -CAR_LEN - 6)) cap = Math.min(cap, CAREFUL_SPEED);
    return cap;
  }

  const run: Run = {
    scenario: sc,
    settings,
    time: 0,
    car: { x: 0, y: laneCentre(0), v: 0, lane: 0, heading: 0 },
    obstacles,
    hits: [],
    braking: false,
    changing: false,
    status: 'running',
    report: { status: 'running', time: 0, minGap: Infinity, collisions: 0, hitKind: null, seenAt: null, speedWhenSeen: 0, maxSpeed: 0, stoppedGap: null },
    step,
    advance(maxTicks: number) {
      for (let i = 0; i < maxTicks && run.status === 'running'; i++) step();
      return run.status !== 'running';
    },
  };

  function sense(): Hit[] {
    const car = run.car;
    const fx = car.x + CAR_LEN;
    const fy = car.y;
    const hits: Hit[] = [];
    for (const s of SENSORS) {
      if (!settings.sensors[s]) continue;
      const info = SENSOR_INFO[s];
      const max = sensorRange(s, sc.weather, settings.range);
      for (const angle of info.angles) {
        const r = (angle * Math.PI) / 180;
        const dx = Math.cos(r);
        const dy = Math.sin(r);
        let best = max;
        let found: Obstacle | null = null;
        for (const o of obstacles) {
          if (!info.sees.includes(o.kind)) continue;
          if (o.x > fx + max + 1 || o.x + o.len < fx - 1) continue;
          const t = rayBox(fx, fy, dx, dy, o, best);
          if (t !== null && t < best) {
            best = t;
            found = o;
          }
        }
        hits.push({ sensor: s, angle, x: fx + dx * best, y: fy + dy * best, d: best, max, id: found?.id ?? null, kind: found?.kind ?? null });
      }
    }
    return hits;
  }

  const moving = (o: Obstacle | undefined) => !!o && !!o.vy && startedAt.has(o.id);

  function step() {
    if (run.status !== 'running') return;
    const car = run.car;
    const fx = car.x + CAR_LEN;

    // Moving things start when the car comes near, then cross the road.
    for (const o of obstacles) {
      if (o.vy === undefined || o.trigger === undefined) continue;
      if (!startedAt.has(o.id) && fx >= o.trigger) startedAt.set(o.id, run.time + (o.delay ?? 0));
      const t0 = startedAt.get(o.id);
      if (t0 !== undefined && run.time >= t0 && o.y < ROAD_TOP + 3) o.y += o.vy * DT;
    }

    // SENSE
    const hits = sense();
    run.hits = hits;

    // PLAN: what is in my path, and how far ahead?
    let ahead = Infinity;
    let blocker: Obstacle | undefined;
    for (const h of hits) {
      if (h.id === null || !matters(h.kind!)) continue;
      const o = obstacles[h.id];
      const lateral = h.y - car.y;
      const d = h.x - fx;
      if (Math.abs(lateral) < CORRIDOR && d > -0.3) {
        if (!firstSeen.has(o.id)) firstSeen.set(o.id, { d: Math.max(0, d), v: car.v, t: run.time });
        if (d < ahead) {
          ahead = Math.max(0, d);
          blocker = o;
        }
      }
    }

    if (!run.changing && blocker && !moving(blocker) && ahead < settings.steer) {
      const target = 1 - car.lane;
      const lo = target * LANE + 0.1;
      const hi = lo + LANE - 0.2;
      const reach = Math.max(settings.steer, 25);
      const clear = !hits.some((h) => h.id !== null && h.kind !== 'kerb' && h.y > lo && h.y < hi && h.x - fx > -1 && h.x - fx < reach);
      if (clear) car.lane = target;
    }

    const cap = speedCap(hits, fx);
    run.braking = ahead < settings.brake;

    // ACT
    if (run.braking) car.v = Math.max(0, car.v - DECEL * DT);
    else if (car.v < cap) car.v = run.time === 0 ? cap : Math.min(cap, car.v + ACCEL * DT);
    else car.v = Math.max(cap, car.v - DECEL * DT);
    const want = laneCentre(car.lane) - car.y;
    const lat = LATERAL * Math.min(1, (car.v + 2) / 5) * DT;
    const dy = Math.abs(want) <= lat ? want : Math.sign(want) * lat;
    car.y += dy;
    car.x += car.v * DT;
    car.heading = Math.atan2(dy / DT, Math.max(car.v, 2));
    run.changing = Math.abs(car.y - laneCentre(car.lane)) > 0.02;
    run.time += DT;
    run.report.maxSpeed = Math.max(run.report.maxSpeed, car.v);

    // Did anything touch the car? How close did things get?
    const cy = car.y - CAR_WID / 2;
    for (const o of obstacles) {
      if (o.x > car.x + 60 || o.x + o.len < car.x - 10) continue;
      const gap = boxGap(car.x, cy, CAR_LEN, CAR_WID, o);
      if (matters(o.kind)) run.report.minGap = Math.min(run.report.minGap, gap);
      if (gap <= 0) {
        // For a surprise, the warning came from whichever moving thing was seen first.
        const surprise = o.kind === 'ball' || o.kind === 'person';
        const candidates = surprise ? obstacles.filter((x) => x.kind === 'ball' || x.kind === 'person') : [o];
        const seen = candidates
          .map((x) => firstSeen.get(x.id))
          .filter((x) => !!x)
          .sort((a, b) => a.t - b.t)[0];
        Object.assign(run.report, { collisions: 1, hitKind: o.kind, seenAt: seen ? seen.d : null, speedWhenSeen: seen ? seen.v : car.v });
        return end('crash');
      }
    }

    if (car.v < 0.05 && Math.abs(dy) < 1e-6) {
      stillFor += DT;
      if (stillFor >= STUCK_AFTER) {
        stoppedGap = Number.isFinite(ahead) ? ahead : null;
        return end('stuck');
      }
    } else stillFor = 0;
    if (car.x >= sc.finish) return end('finished');
    if (run.time >= MAX_TIME) return end('stuck');
  }

  function end(status: Status) {
    run.status = status;
    Object.assign(run.report, { status, time: run.time, stoppedGap });
  }

  run.hits = sense();
  run.car.v = speedCap(run.hits, CAR_LEN);
  return run;
}

/** Plays a whole run straight through (for tests and the batch of test drives). */
export function simulate(sc: Scenario, settings: Settings): Report {
  const r = startRun(sc, settings);
  r.advance(1e6);
  return r.report;
}

const KIND_NAME: Record<Kind, string> = {
  car: 'broken-down car',
  cones: 'road works',
  ball: 'ball',
  person: 'person',
  parked: 'parked car',
  kerb: 'kerb',
};
export const kindName = (k: Kind) => KIND_NAME[k];

/** Bit's explanation of a run: always says why, and what to try next. */
export function explain(report: Report, settings: Settings, sc: Scenario): string {
  if (report.status === 'finished') {
    const close = report.minGap < 0.5 ? ` It came within ${report.minGap.toFixed(1)} m of something, though. Engineers would want a bigger safety margin.` : '';
    return `No collisions, finished in ${report.time.toFixed(1)} s.${close}`;
  }
  if (report.status === 'stuck') {
    if (report.stoppedGap !== null && report.stoppedGap >= settings.steer)
      return `The car stopped ${report.stoppedGap.toFixed(0)} m behind the obstacle and waited forever: it only steers away from things closer than ${Math.round(settings.steer)} m. A car that freezes isn't safe either. Raise the steer-away distance or lower the brake distance.`;
    return 'The car stopped and never moved on. A car that freezes is not safe either. Check the brake and steer-away distances.';
  }
  const what = kindName(report.hitKind ?? 'car');
  const v = report.speedWhenSeen;
  const need = stoppingDistance(v);
  const atKmh = Math.round(kmh(v));
  const sight = sightRange(settings, sc.weather);
  const surprise = report.hitKind === 'ball' || report.hitKind === 'person';
  if (report.seenAt === null) {
    if (!settings.sensors.camera && !settings.sensors.lidar)
      return `None of the switched-on sensors noticed the ${what}. Radar can miss small or plastic things, so the car needs a camera or lidar too.`;
    return `The ${what} was never seen in time: in ${sc.weather === 'clear' ? 'this test' : sc.weather === 'fog' ? 'fog' : 'the dark'}, your sensors only reach ${sight} m. Slow down, or add a sensor that sees further.`;
  }
  if (report.seenAt + 0.5 < need) {
    if (surprise)
      return `Something came out from between the parked cars only ${report.seenAt.toFixed(0)} m ahead. At ${atKmh} km/h the car needs ${need.toFixed(0)} m to stop. Nobody can see behind parked cars, so slow down where people might step out.`;
    const extra = sc.weather === 'night' && !settings.sensors.lidar ? ' Lidar works in the dark.' : sc.weather === 'fog' ? ' In fog, slowing down is what really helps.' : '';
    return `The car first saw the ${what} ${report.seenAt.toFixed(0)} m ahead, but at ${atKmh} km/h it needs ${need.toFixed(0)} m to stop. Slow down so it can stop within what it sees.${extra}`;
  }
  if (settings.brake < need)
    return `The car saw the ${what} in time but braked too late: your brake distance is ${Math.round(settings.brake)} m, and stopping from ${atKmh} km/h takes ${need.toFixed(0)} m.`;
  if (surprise)
    return `The car slowed for the ball, then sped up again just as the person stepped out. A ball in the road often means someone will follow it, so stay slow.`;
  return `The car clipped the ${what} while changing lanes. Try steering away earlier, or driving a little slower.`;
}
