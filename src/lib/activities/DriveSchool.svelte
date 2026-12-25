<!--
  Drive School (Lab 11): tune a simulated self-driving car, then run it. Seen from above,
  the car casts rays for each switched-on sensor (camera, lidar, radar); weather changes
  how far each reaches. The student sets speed, sensor range, brake distance and
  steer-away distance, and switches sensors on or off.

  school mode: four scenarios (clear day, fog, night, a surprise from between parked
  cars). Each run ends with a report (time, closest gap, collisions) and Bit's reason,
  with numbers. Goal: finish every scenario without a collision (settings may change
  between scenarios). Driving slowly always works, so the goal is always reachable.

  suite mode: "testing in simulation". One set of settings must pass a seeded batch of
  test drives that mix weather and surprises. Two extra rules can be switched on: match
  speed to what the sensors can see, and slow to 30 km/h beside parked cars. Any test
  can be replayed. Goal: pass every test drive.

  props: {
    mode?: 'school' | 'suite',                                  // default 'school'
    scenarios?: ('clear' | 'fog' | 'night' | 'surprise')[],    // school: default all four
    tests?: number, seed?: number                               // suite: default 12 drives, seed 11
  }
  metrics (school): { passed, runs, crashes, fixedCrash, lidarNight }
  metrics (suite):  { passed, tests, avgTime (s), suiteSpeed (km/h), rules, runs }
-->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import {
    CAR_LEN,
    CAR_WID,
    DT,
    LANE,
    ROAD_TOP,
    SCENARIOS,
    SCENARIO_INFO,
    SENSORS,
    SENSOR_INFO,
    explain,
    ms,
    scenario,
    sensorRange,
    sightRange,
    startRun,
    stoppingDistance,
    variations,
    type CarState,
    type Hit,
    type Obstacle,
    type Report,
    type Run,
    type Scenario,
    type ScenarioId,
    type Settings,
    type Status,
    type Weather,
  } from '$lib/sims/drive';
  import { sfx } from '$lib/sound';
  import { reducedMotion } from './parts/motion';
  import type { ActivityProps } from './types';

  let { props, tier, color, avatarColor, oncomplete }: ActivityProps = $props();
  const uid = $props.id();

  // svelte-ignore state_referenced_locally
  const suite = props.mode === 'suite';
  // svelte-ignore state_referenced_locally
  const wanted: ScenarioId[] = Array.isArray(props.scenarios) ? props.scenarios : SCENARIOS;
  const ids = wanted.filter((s) => SCENARIOS.includes(s));
  if (!ids.length) ids.push(...SCENARIOS);
  // svelte-ignore state_referenced_locally
  const tests: Scenario[] = suite ? variations(Math.max(4, Math.min(16, Number(props.tests) || 12)), Number(props.seed) || 11) : [];

  const SENSOR_EMOJI: Record<string, string> = { camera: '📷', lidar: '🔦', radar: '📡' };
  const WEATHER_EMOJI: Record<Weather, string> = { clear: '☀️', fog: '🌫️', night: '🌙' };

  // ---------------------------------------------------------------- settings
  let speedKmh = $state(60);
  let range = $state(60);
  let brake = $state(25);
  let steer = $state(35);
  let sensors = $state({ camera: true, lidar: false, radar: false });
  let adapt = $state(false);
  let careful = $state(false);
  const settings = $derived<Settings>({
    speed: ms(speedKmh),
    range,
    brake,
    steer,
    sensors: { camera: sensors.camera, lidar: sensors.lidar, radar: sensors.radar },
    adapt: suite && adapt,
    careful: suite && careful,
  });

  let current = $state<ScenarioId>(ids[0]);
  let picked = $state(0);
  const shown = $derived<Scenario>(suite ? tests[picked] : scenario(current));
  const stopping = $derived(stoppingDistance(ms(speedKmh)));
  const sight = $derived(sightRange(settings, shown.weather));

  // ---------------------------------------------------------------- the picture
  type View = { car: CarState; obstacles: Obstacle[]; hits: Hit[]; braking: boolean; changing: boolean; time: number; status: Status; finish: number; weather: Weather; gap: number };
  const snap = (r: Run): View => ({
    car: { ...r.car },
    obstacles: r.obstacles.map((o) => ({ ...o })),
    hits: r.hits,
    braking: r.braking,
    changing: r.changing,
    time: r.time,
    status: r.status,
    finish: r.scenario.finish,
    weather: r.scenario.weather,
    gap: r.report.minGap,
  });

  let view = $state.raw<View>(untrack(() => snap(startRun(shown, settings))));
  let running = $state(false);
  let run: Run | null = null;
  let raf = 0;

  // While not running, show the car at the start with its rays, so tuning is visible.
  $effect(() => {
    const sc = shown;
    const s = settings;
    untrack(() => {
      if (!running) view = snap(startRun(sc, s));
    });
  });

  function stop() {
    cancelAnimationFrame(raf);
    run = null;
    running = false;
  }
  onDestroy(() => cancelAnimationFrame(raf));

  // ---------------------------------------------------------------- school mode
  let results = $state<Partial<Record<ScenarioId, Report>>>({});
  const crashedIn = new Set<ScenarioId>();
  const passedIds = new Set<ScenarioId>();
  let runs = 0;
  let crashes = 0;
  let fixedCrash = 0;
  let lidarNight = 0;
  let schoolDone = false;

  let message = $state({
    mood: 'talk',
    text: suite
      ? 'One set of rules has to pass every test drive. Run them all, then watch any that fail.'
      : 'Pick a scenario and press Run. The coloured rays show how far each sensor can reach.',
  });
  const say = (mood: string, text: string) => (message = { mood, text });

  function rangesText(w: Weather) {
    return SENSORS.filter((s) => sensors[s])
      .map((s) => `${SENSOR_INFO[s].name.toLowerCase()} ${sensorRange(s, w, range)} m${s === 'radar' ? ' (cars only)' : ''}`)
      .join(' · ');
  }

  function pickScenario(id: ScenarioId) {
    if (running) return;
    current = id;
    sfx.pop();
    const info = SCENARIO_INFO[id];
    say('talk', `${info.name}: ${info.text}`);
  }

  function animate(sc: Scenario, done: (r: Run) => void) {
    stop();
    const r = startRun(sc, settings);
    run = r;
    running = true;
    view = snap(r);
    sfx.pop();
    // Plays at 3.5× real time while something is happening (braking, changing lane,
    // anything within 25 m), 10× while cruising. Reduced motion jumps to the end.
    const quick = reducedMotion();
    let last = performance.now();
    let owed = 0;
    const busy = () => r.braking || r.changing || r.hits.some((h) => h.id !== null && h.kind !== 'parked' && h.kind !== 'kerb' && h.d < 25);
    const frame = (now: number) => {
      if (run !== r) return;
      owed += Math.min(0.1, (now - last) / 1000) * (busy() ? 70 : 200);
      last = now;
      const per = quick ? 400 : Math.floor(owed);
      owed -= per;
      const ended = r.advance(per);
      view = snap(r);
      if (ended) {
        running = false;
        run = null;
        done(r);
      } else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  function runScenario() {
    if (running) return stop();
    const id = current;
    animate(scenario(id), (r) => {
      runs += 1;
      const rep = r.report;
      results = { ...results, [id]: rep };
      const why = explain(rep, settings, r.scenario);
      if (rep.status === 'finished') {
        if (crashedIn.has(id)) fixedCrash = 1;
        if (id === 'night' && settings.sensors.lidar) lidarNight = 1;
        passedIds.add(id);
        const left = ids.filter((x) => !passedIds.has(x));
        sfx.chime();
        if (!left.length) {
          say('cheer', `${why} Every scenario passed! Real teams test like this thousands of times before a car meets a real road.`);
          if (!schoolDone) sfx.fanfare();
          schoolDone = true;
        } else say('cheer', `${why} Next, try ${SCENARIO_INFO[left[0]].name.toLowerCase()}.`);
        if (schoolDone) oncomplete({ passed: passedIds.size, runs, crashes, fixedCrash, lidarNight });
      } else {
        if (rep.status === 'crash') {
          crashes += 1;
          crashedIn.add(id);
        }
        sfx.soft();
        say('oops', `${why} In a simulator, a crash is a free lesson. Change something and run it again.`);
      }
    });
  }

  // ---------------------------------------------------------------- suite mode
  let suiteResults = $state<(Report | null)[]>(tests.map(() => null));
  let testing = $state(false);
  /** The settings the shown results were made with: change them and the results are out of date. */
  let suiteKey = $state('');
  const stale = $derived(suiteKey !== '' && suiteKey !== JSON.stringify(settings));
  let suiteRuns = 0;
  const suitePassed = $derived(suiteResults.filter((r) => r?.status === 'finished').length);
  const suiteDone = $derived(suiteResults.every(Boolean));
  const suiteAvg = $derived(suiteDone ? suiteResults.reduce((a, r) => a + (r?.time ?? 0), 0) / tests.length : 0);
  const suiteGap = $derived(suiteDone ? Math.min(...suiteResults.map((r) => r?.minGap ?? Infinity)) : 0);

  function runAll() {
    if (testing) return;
    stop();
    testing = true;
    suiteResults = tests.map(() => null);
    sfx.pop();
    const s = settings;
    suiteKey = JSON.stringify(s);
    const out: (Report | null)[] = tests.map(() => null);
    let i = 0;
    let r = startRun(tests[0], s);
    const frame = () => {
      let budget = 900;
      while (budget > 0 && i < tests.length) {
        const before = r.time;
        const ended = r.advance(budget);
        budget -= Math.max(1, Math.round((r.time - before) / DT));
        if (ended) {
          out[i] = r.report;
          i += 1;
          if (i < tests.length) r = startRun(tests[i], s);
        }
      }
      suiteResults = [...out];
      if (i < tests.length) raf = requestAnimationFrame(frame);
      else finishSuite(s);
    };
    raf = requestAnimationFrame(frame);
  }

  function finishSuite(s: Settings) {
    testing = false;
    suiteRuns += 1;
    const failed = suiteResults.findIndex((r) => r?.status !== 'finished');
    if (failed < 0) {
      sfx.fanfare();
      const rules = (s.adapt ? 1 : 0) + (s.careful ? 1 : 0);
      const fast = Math.round(suiteAvg * 10) / 10;
      say(
        'cheer',
        `All ${tests.length} test drives passed, averaging ${fast.toFixed(1)} s each. That's evidence for a safety case, not proof: real roads hold surprises no test list includes.${rules < 2 ? ' Can smarter rules make it quicker and still safe?' : ''}`,
      );
      oncomplete({ passed: tests.length, tests: tests.length, avgTime: Math.round(suiteAvg), suiteSpeed: speedKmh, rules, runs: suiteRuns });
    } else {
      picked = failed;
      sfx.soft();
      const t = tests[failed];
      const why = explain(suiteResults[failed]!, s, t);
      say('oops', `${suitePassed} of ${tests.length} passed. Test ${failed + 1} (${t.weather}${t.surprise ? ' with a surprise' : ''}) failed: ${why}`);
    }
  }

  function pickTest(i: number) {
    if (testing) return;
    stop();
    picked = i;
    sfx.pop();
    const r = suiteResults[i];
    const t = tests[i];
    if (r && !stale) say(r.status === 'finished' ? 'talk' : 'think', `Test ${i + 1} (${t.weather}${t.surprise ? ', surprise' : ''}): ${explain(r, settings, t)}`);
    else say('talk', `Test ${i + 1}: ${t.weather}${t.surprise ? ', with a surprise somewhere' : ''}. Press Watch to see it.`);
  }

  function watch() {
    if (testing) return;
    if (running) return stop();
    const i = picked;
    animate(tests[i], (r) => {
      const why = explain(r.report, settings, r.scenario);
      say(r.report.status === 'finished' ? 'talk' : 'oops', `Test ${i + 1}: ${why}`);
    });
  }

  // ---------------------------------------------------------------- drawing
  const W = 1040;
  const H = 160;
  const K = 12; // pixels per metre
  const Y_HI = ROAD_TOP + 1.2;
  const Y_LO = -3.6;
  const TOP = 2;
  const sy = (y: number) => TOP + (Y_HI - y) * K;
  const camX = $derived(view.car.x - 6);
  const sx = (x: number) => (x - camX) * K;
  const front = $derived(view.car.x + CAR_LEN);
  const visible = $derived(view.obstacles.filter((o) => o.x + o.len > camX - 2 && o.x < camX + W / K + 2 && o.kind !== 'kerb'));
  const ticks = $derived([10, 20, 30, 40, 50, 60, 70].filter((d) => sx(front + d) < W - 20));
  const roadBottom = sy(Y_LO);
  const dash = $derived(((camX * K) % 36 + 36) % 36);
  const speedNow = $derived(Math.round(view.car.v * 3.6));

  const resultOf = (r: Report | null | undefined) => (!r ? 'none' : r.status === 'finished' ? 'pass' : 'fail');
  const statusWord = (r: Report) => (r.status === 'finished' ? 'Finished' : r.status === 'crash' ? 'Collision' : 'Stuck');
  const report = $derived(suite ? (stale ? null : suiteResults[picked]) : results[current]);
</script>

<div
  class={['drive', { suite }]}
  style="--c: {color}"
  data-status={running || testing ? 'running' : 'idle'}
  data-suite={suite ? (testing ? 'running' : suiteDone && !stale ? (suitePassed === tests.length ? 'passed' : 'failed') : 'none') : undefined}
>
  <!-- On a phone the road scrolls sideways, so the keyboard must reach it. -->
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="card road-card" role="region" aria-label="The road" tabindex="0">
    <svg viewBox="0 0 {W} {H}" role="img" aria-label="Top-down view of the road. The car drives right; coloured rays show what its sensors reach.">
      <defs>
        <linearGradient id="fog-{uid}" gradientUnits="userSpaceOnUse" x1={sx(front)} x2={sx(front + 22)} y1="0" y2="0">
          <stop offset="0" class="fog-stop" stop-opacity="0.05" />
          <stop offset="1" class="fog-stop" stop-opacity="0.92" />
        </linearGradient>
        <linearGradient id="night-{uid}" gradientUnits="userSpaceOnUse" x1={sx(front)} x2={sx(front + 24)} y1="0" y2="0">
          <stop offset="0" class="night-stop" stop-opacity="0" />
          <stop offset="1" class="night-stop" stop-opacity="0.86" />
        </linearGradient>
        <pattern id="works-{uid}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="12" height="12" class="works-a" />
          <rect width="6" height="12" class="works-b" />
        </pattern>
        <pattern id="finish-{uid}" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" class="chk-a" />
          <rect width="4" height="4" class="chk-b" />
          <rect x="4" y="4" width="4" height="4" class="chk-b" />
        </pattern>
      </defs>

      <rect x="0" y={TOP} width={W} height={roadBottom - TOP} class="verge" />
      <rect x="0" y={sy(ROAD_TOP + 0.3)} width={W} height={sy(-2.6) - sy(ROAD_TOP + 0.3)} class="asphalt" />
      <rect x="0" y={sy(0)} width={W} height={sy(-2.6) - sy(0)} class="parking" />
      <rect x="0" y={sy(ROAD_TOP + 0.7)} width={W} height={0.4 * K} class="kerb" />
      <rect x="0" y={sy(-2.6)} width={W} height={0.4 * K} class="kerb" />
      <line x1="0" x2={W} y1={sy(0)} y2={sy(0)} class="edge-line" />
      <line x1="0" x2={W} y1={sy(ROAD_TOP)} y2={sy(ROAD_TOP)} class="edge-line" />
      <line x1="0" x2={W} y1={sy(LANE)} y2={sy(LANE)} class="lane-line" stroke-dashoffset={dash} />

      {#if sx(view.finish) < W}
        <rect x={sx(view.finish)} y={sy(ROAD_TOP)} width="10" height={sy(0) - sy(ROAD_TOP)} fill="url(#finish-{uid})" />
        <text x={sx(view.finish) + 16} y={sy(LANE) + 5} class="finish-label">FINISH</text>
      {/if}

      {#each visible as o (o.id)}
        {#if o.kind === 'parked'}
          <rect x={sx(o.x)} y={sy(o.y + o.wid)} width={o.len * K} height={o.wid * K} rx="5" class="parked" />
        {:else if o.kind === 'car'}
          <g class="stalled">
            <rect x={sx(o.x)} y={sy(o.y + o.wid)} width={o.len * K} height={o.wid * K} rx="5" />
            <text x={sx(o.x + o.len / 2)} y={sy(o.y + o.wid / 2) + 5} text-anchor="middle" class="emoji tag">⚠️</text>
          </g>
        {:else if o.kind === 'cones'}
          <rect x={sx(o.x)} y={sy(o.y + o.wid)} width={o.len * K} height={o.wid * K} rx="4" fill="url(#works-{uid})" class="works" />
          <text x={sx(o.x) + 4} y={sy(o.y + o.wid / 2) + 7} class="emoji tag">🚧</text>
        {:else if o.kind === 'ball'}
          <text x={sx(o.x + o.len / 2)} y={sy(o.y + o.wid / 2) + 5} text-anchor="middle" class="emoji mover">⚽</text>
        {:else if o.kind === 'person'}
          <text x={sx(o.x + o.len / 2)} y={sy(o.y + o.wid / 2) + 7} text-anchor="middle" class="emoji mover person">🚶</text>
        {/if}
      {/each}

      {#if view.weather === 'night'}
        <rect x="0" y={TOP} width={W} height={roadBottom - TOP} class="night-dim" />
        <rect x={sx(front)} y={TOP} width={Math.max(0, W - sx(front))} height={roadBottom - TOP} fill="url(#night-{uid})" />
      {:else if view.weather === 'fog'}
        <rect x={sx(front)} y={TOP} width={Math.max(0, W - sx(front))} height={roadBottom - TOP} fill="url(#fog-{uid})" />
      {/if}

      <g class="rays">
        {#each view.hits as h}
          <line x1={sx(front)} y1={sy(view.car.y)} x2={sx(h.x)} y2={sy(h.y)} class="ray {h.sensor}" />
          {#if h.id !== null && h.kind !== 'kerb'}
            <circle cx={sx(h.x)} cy={sy(h.y)} r="2.6" class="hit {h.sensor}" />
          {/if}
        {/each}
      </g>

      <g transform="translate({sx(view.car.x)} {sy(view.car.y)}) rotate({(-view.car.heading * 180) / Math.PI} {(CAR_LEN * K) / 2} 0)" class="me">
        <rect x="0" y={(-CAR_WID * K) / 2} width={CAR_LEN * K} height={CAR_WID * K} rx="6" class="body" />
        <rect x={CAR_LEN * K * 0.58} y={(-CAR_WID * K) / 2 + 3} width={CAR_LEN * K * 0.2} height={CAR_WID * K - 6} rx="3" class="glass" />
        <rect x="1" y={(-CAR_WID * K) / 2 + 2} width="3" height="5" class={['tail', { on: view.braking }]} />
        <rect x="1" y={(CAR_WID * K) / 2 - 7} width="3" height="5" class={['tail', { on: view.braking }]} />
      </g>

      <g class="ruler">
        <line x1={sx(front)} x2={W - 10} y1={H - 12} y2={H - 12} />
        {#each ticks as d}
          <line x1={sx(front + d)} x2={sx(front + d)} y1={H - 16} y2={H - 8} />
          <text x={sx(front + d)} y={H - 1} text-anchor="middle">{d} m</text>
        {/each}
        <text x={sx(front) - 4} y={H - 1} text-anchor="end">ahead of the car →</text>
      </g>
    </svg>

    <div class="legend" aria-hidden="true">
      {#each SENSORS as s}
        <span class={['key', s, { off: !sensors[s] }]}><i></i>{SENSOR_INFO[s].name}</span>
      {/each}
    </div>
  </div>

  <div class="panels">
    <!-- A: what to run -->
    <div class="card panel">
      {#if !suite}
        <p class="eyebrow">Scenario</p>
        <div class="scns" role="radiogroup" aria-label="Scenario">
          {#each ids as id}
            {const info = $derived(SCENARIO_INFO[id])}
            <button
              class={['scn', resultOf(results[id]), { on: current === id }]}
              data-id={id}
              data-result={resultOf(results[id])}
              role="radio"
              aria-checked={current === id}
              disabled={running}
              onclick={() => pickScenario(id)}
            >
              <span class="emoji">{info.emoji}</span>
              <span class="nm">{info.name}</span>
              <span class="res mono">
                {#if results[id]?.status === 'finished'}✓ {results[id]!.time.toFixed(1)} s{:else if results[id]}✗{:else}–{/if}
              </span>
            </button>
          {/each}
        </div>
        <Button class="run-btn" variant={running ? 'secondary' : 'success'} onclick={runScenario}>
          {#if running}■ Stop{:else}<Icon name="play" size={18} /> Run {SCENARIO_INFO[current].name.toLowerCase()}{/if}
        </Button>
      {:else}
        <p class="eyebrow">Test drives · {suiteDone && !stale ? `${suitePassed}/${tests.length} ✓` : `${tests.length} to pass`}</p>
        <div class="dots">
          {#each tests as t, i}
            {const res = $derived(stale ? 'none' : resultOf(suiteResults[i]))}
            <button
              class={['test-dot', res, { on: picked === i }]}
              data-index={i}
              data-result={res}
              aria-pressed={picked === i}
              aria-label="Test drive {i + 1}: {t.weather}{t.surprise ? ' with a surprise' : ''}, {res === 'none' ? 'not run' : res === 'pass' ? 'passed' : 'failed'}"
              disabled={testing}
              onclick={() => pickTest(i)}
            >
              <span class="emoji">{WEATHER_EMOJI[t.weather]}</span><span class="mono n">{i + 1}</span>
              {#if t.surprise}<span class="emoji sp">⚽</span>{/if}
              {#if res !== 'none'}<span class="mark">{res === 'pass' ? '✓' : '✗'}</span>{/if}
            </button>
          {/each}
        </div>
        <Button class="run-tests" variant="success" onclick={runAll} disabled={testing || running}><Icon name="play" size={18} /> Run all {tests.length} test drives</Button>
        <Button class="watch-btn" variant="secondary" onclick={watch} disabled={testing}>
          {#if running}■ Stop{:else}Watch test {picked + 1}{/if}
        </Button>
      {/if}
    </div>

    <!-- B: the car -->
    <div class="card panel">
      <p class="eyebrow">Sensors</p>
      <div class="sensors">
        {#each SENSORS as s}
          <button class={['sensor', s, { on: sensors[s] }]} data-sensor={s} aria-pressed={sensors[s]} disabled={running || testing} onclick={() => ((sensors[s] = !sensors[s]), sfx.pop())}>
            <span class="emoji">{SENSOR_EMOJI[s]}</span>{SENSOR_INFO[s].name}<span class="tick">{sensors[s] ? '✓' : ''}</span>
          </button>
        {/each}
      </div>
      <p class="ranges mono">{WEATHER_EMOJI[shown.weather]} reach here: {rangesText(shown.weather) || 'no sensors on!'}</p>
      <div class="sliders">
        <label class="slider">
          <span>Speed <b class="mono">{speedKmh} km/h</b></span>
          <input class="speed" type="range" min="10" max="90" step="5" bind:value={speedKmh} disabled={running || testing} />
        </label>
        <label class="slider">
          <span>Sensor range <b class="mono">{range} m</b></span>
          <input class="range" type="range" min="20" max="100" step="5" bind:value={range} disabled={running || testing} />
        </label>
        <label class="slider">
          <span>Brake within <b class="mono">{brake} m</b></span>
          <input class="brake" type="range" min="5" max="60" step="1" bind:value={brake} disabled={running || testing} />
        </label>
        <label class="slider">
          <span>Steer away within <b class="mono">{steer} m</b></span>
          <input class="steer" type="range" min="5" max="60" step="1" bind:value={steer} disabled={running || testing} />
        </label>
      </div>
      <p class="readout">
        Stopping from {speedKmh} km/h: <b class="mono">{stopping.toFixed(0)} m</b> · sensors see: <b class="mono">{sight} m</b>
        {#if sight < stopping && !(suite && adapt)}<span class="warn-text">⚠ can't stop within sight</span>{:else if brake < stopping}<span class="warn-text">⚠ brakes too late</span>{/if}
      </p>
      {#if suite}
        <div class="rules">
          <button class={['rule', { on: adapt }]} data-rule="adapt" aria-pressed={adapt} disabled={running || testing} onclick={() => ((adapt = !adapt), sfx.pop())}>
            <span class="tick">{adapt ? '✓' : ''}</span>Never faster than I can stop within sight
          </button>
          <button class={['rule', { on: careful }]} data-rule="careful" aria-pressed={careful} disabled={running || testing} onclick={() => ((careful = !careful), sfx.pop())}>
            <span class="tick">{careful ? '✓' : ''}</span>30 km/h beside parked cars
          </button>
        </div>
      {/if}
    </div>

    <!-- C: what happened -->
    <div class="card panel report">
      <p class="eyebrow report-head">
        <span>{running ? 'Live' : 'Run report'} · {suite ? `test ${picked + 1}` : SCENARIO_INFO[current].name}</span>
        {#if view.status === 'crash'}<span class="chip bad">✗ Collision</span>
        {:else if view.status === 'finished'}<span class="chip good">✓ Finished</span>
        {:else if view.status === 'stuck'}<span class="chip warn">⏸ Stuck</span>
        {:else if running && view.braking}<span class="chip warn">Braking</span>
        {:else if running && view.changing}<span class="chip">Changing lane</span>{/if}
      </p>
      {#if running}
        <div class="stats live">
          <div><b class="mono">{speedNow} km/h</b><span>speed</span></div>
          <div><b class="mono">{view.time.toFixed(1)} s</b><span>time</span></div>
          <div><b class="mono">{Number.isFinite(view.gap) ? `${view.gap.toFixed(1)} m` : '–'}</b><span>closest gap</span></div>
        </div>
      {:else if suite && suiteDone && !stale}
        <div class="stats">
          <div><b class="mono">{suitePassed}/{tests.length}</b><span>passed</span></div>
          <div><b class="mono">{suiteAvg.toFixed(1)} s</b><span>avg time</span></div>
          <div><b class="mono">{Number.isFinite(suiteGap) ? suiteGap.toFixed(1) : '–'} m</b><span>closest gap</span></div>
        </div>
      {:else}
        <div class="stats">
          <div><b class="mono">{report ? `${report.time.toFixed(1)} s` : '–'}</b><span>{report ? statusWord(report) : 'time'}</span></div>
          <div><b class="mono">{report && Number.isFinite(report.minGap) ? `${report.minGap.toFixed(1)} m` : '–'}</b><span>closest gap</span></div>
          <div><b class={['mono', { bad: report?.collisions }]}>{report ? report.collisions : '–'}</b><span>collisions</span></div>
        </div>
      {/if}
      <div class="say" aria-live="polite">
        <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
        <p>{message.text}</p>
      </div>
    </div>
  </div>
</div>

<style>
  .drive {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .road-card {
    position: relative;
    padding: 6px;
    overflow: hidden;
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--radius-sm);
  }
  .verge {
    fill: color-mix(in srgb, var(--mint) 20%, var(--surface));
  }
  .asphalt {
    fill: color-mix(in srgb, var(--ink) 42%, var(--surface-2));
  }
  .parking {
    fill: color-mix(in srgb, var(--ink) 30%, var(--surface-2));
  }
  :global([data-theme='dark']) .asphalt {
    fill: color-mix(in srgb, var(--ink) 22%, var(--surface-2));
  }
  :global([data-theme='dark']) .parking {
    fill: color-mix(in srgb, var(--ink) 14%, var(--surface-2));
  }
  .kerb {
    fill: var(--ink-faint);
  }
  .edge-line,
  .lane-line {
    stroke: var(--surface);
    stroke-width: 2;
  }
  .lane-line {
    stroke-dasharray: 20 16;
  }
  :global([data-theme='dark']) .edge-line,
  :global([data-theme='dark']) .lane-line {
    stroke: var(--ink-soft);
  }
  .finish-label {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    fill: var(--ink-soft);
  }
  .chk-a {
    fill: var(--surface);
  }
  .chk-b {
    fill: var(--ink);
  }
  .parked {
    fill: color-mix(in srgb, var(--ink-faint) 55%, var(--surface));
    stroke: #1b1838;
    stroke-width: 1.3;
  }
  .stalled rect {
    fill: var(--coral);
    stroke: #1b1838;
    stroke-width: 1.5;
  }
  .works {
    stroke: #1b1838;
    stroke-width: 1.3;
  }
  .works-a {
    fill: var(--sun);
  }
  .works-b {
    fill: var(--surface);
  }
  .tag {
    font-size: 13px;
  }
  .mover {
    font-size: 15px;
  }
  .person {
    font-size: 19px;
  }
  .night-dim {
    fill: var(--ink);
    opacity: 0.38;
  }
  .night-stop {
    stop-color: var(--ink);
  }
  :global([data-theme='dark']) .night-dim {
    fill: var(--bg);
    opacity: 0.6;
  }
  :global([data-theme='dark']) .night-stop {
    stop-color: var(--bg);
  }
  .fog-stop {
    stop-color: color-mix(in srgb, var(--ink-faint) 25%, var(--surface));
  }
  :global([data-theme='dark']) .fog-stop {
    stop-color: color-mix(in srgb, var(--ink-faint) 70%, var(--surface));
  }
  .ray {
    stroke-width: 1.3;
    opacity: 0.8;
  }
  .ray.camera,
  .hit.camera,
  .key.camera i {
    stroke: var(--sky);
    fill: var(--sky);
    background: var(--sky);
  }
  .ray.lidar,
  .hit.lidar,
  .key.lidar i {
    stroke: var(--mint);
    fill: var(--mint);
    background: var(--mint);
  }
  .ray.radar,
  .hit.radar,
  .key.radar i {
    stroke: var(--sun-deep);
    fill: var(--sun-deep);
    background: var(--sun-deep);
  }
  .ray.radar {
    stroke-width: 2.4;
    opacity: 0.55;
  }
  .me .body {
    fill: var(--c);
    stroke: #1b1838;
    stroke-width: 1.8;
  }
  .me .glass {
    fill: color-mix(in srgb, var(--sky) 55%, var(--ink));
  }
  .tail {
    fill: color-mix(in srgb, var(--rose) 40%, var(--ink));
  }
  .tail.on {
    fill: var(--rose);
  }
  .ruler line {
    stroke: var(--ink-soft);
    stroke-width: 1.2;
  }
  .ruler text {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .chip.good {
    background: var(--mint-soft);
    color: var(--mint-ink);
  }
  .chip.bad {
    background: var(--rose-soft);
    color: var(--ink);
  }
  .chip.warn {
    background: var(--sun-soft);
    color: var(--amber-ink);
  }
  .legend {
    position: absolute;
    top: 12px;
    right: 14px;
    display: flex;
    gap: 10px;
    padding: 2px 10px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    font-size: var(--fs-tiny);
  }
  .key {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .key i {
    display: inline-block;
    width: 14px;
    height: 3px;
    border-radius: 2px;
  }
  .key.off {
    opacity: 0.4;
    text-decoration: line-through;
  }

  .panels {
    display: grid;
    grid-template-columns: 250px minmax(0, 1fr) 330px;
    gap: 12px;
    align-items: stretch;
  }
  .suite .panels {
    grid-template-columns: 290px minmax(0, 1fr) 320px;
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .eyebrow {
    margin: 0;
  }
  .scns {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .scn,
  .sensor,
  .rule,
  .test-dot {
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    text-align: left;
  }
  .scn:disabled,
  .sensor:disabled,
  .rule:disabled,
  .test-dot:disabled {
    cursor: default;
    opacity: 0.7;
  }
  .scn.on,
  .test-dot.on {
    border-color: var(--primary);
    box-shadow: inset 0 0 0 2px var(--primary);
  }
  .scn .nm {
    flex: 1;
    font-weight: 600;
  }
  .scn .res {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .scn.pass .res {
    color: var(--mint-ink);
    background: var(--mint-soft);
    border-radius: var(--radius-pill);
    padding: 0 8px;
  }
  .scn.fail .res {
    color: var(--ink);
    background: var(--rose-soft);
    border-radius: var(--radius-pill);
    padding: 0 8px;
  }
  :global([data-theme='dark']) .scn.pass .res {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .dots {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .test-dot {
    position: relative;
    justify-content: center;
    gap: 3px;
    padding: 0 4px;
  }
  .test-dot .n {
    font-size: var(--fs-tiny);
    font-weight: 700;
  }
  .test-dot .sp {
    font-size: 11px;
  }
  .test-dot.pass {
    background: var(--mint-soft);
  }
  .test-dot.fail {
    background: var(--rose-soft);
  }
  .test-dot .mark {
    position: absolute;
    top: -6px;
    right: -4px;
    font-size: 12px;
    font-weight: 700;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .sensors {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .sensor {
    justify-content: center;
    gap: 6px;
    font-weight: 600;
  }
  .sensor .tick,
  .rule .tick {
    min-width: 12px;
    color: var(--mint-ink);
  }
  .sensor.on,
  .rule.on {
    background: var(--primary-soft);
    border-color: var(--primary);
  }
  :global([data-theme='dark']) .sensor .tick,
  :global([data-theme='dark']) .rule .tick {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .ranges {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .sliders {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px 16px;
  }
  .slider {
    display: grid;
    gap: 0;
    font-size: var(--fs-small);
  }
  input[type='range'] {
    /* A 44 px tall hit area that only takes 32 px of layout. */
    width: 100%;
    height: 44px;
    margin: -6px 0;
    accent-color: var(--primary);
  }
  .readout {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .warn-text {
    margin-left: 6px;
    color: var(--amber-ink);
    background: var(--sun-soft);
    border-radius: var(--radius-pill);
    padding: 0 8px;
    font-size: var(--fs-tiny);
    font-weight: 700;
  }
  .rules {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .rule {
    font-size: var(--fs-tiny);
    line-height: 1.2;
    padding: 4px 10px;
  }
  .report-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 26px;
  }
  .report-head .chip {
    font-family: var(--font-body);
    text-transform: none;
    letter-spacing: 0;
    padding: 1px 10px;
    font-size: var(--fs-tiny);
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .stats div {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 6px 4px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .stats b {
    font-size: var(--fs-body);
  }
  .stats b.bad {
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
  }
  .stats span {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .say {
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .say p {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.35;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .panels,
    .suite .panels {
      grid-template-columns: minmax(0, 1fr);
    }
    .sensor {
      min-width: 0;
      padding: 0 4px;
      gap: 4px;
      font-size: var(--fs-small);
    }
    .road-card {
      overflow-x: auto;
    }
    .road-card svg {
      width: 720px;
      max-width: none;
    }
  }
</style>
