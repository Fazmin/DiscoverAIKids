<!--
  Filter Studio, detect mode (Lab 6): template matching. A 15 × 15 "face filter" slides
  over every position in a scene; at each one, a match score from −1 to 1 says how
  closely the window looks like the filter. Positions above the threshold become boxes
  (keeping only the best box in each neighbourhood). Lower thresholds catch more faces
  and more false alarms; higher ones miss unusual faces. Done when a threshold finds
  every face with no false alarms.
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { FACE, SCENE_H, SCENE_THINGS, SCENE_W, detect, faceTemplate, grade, matchScores, scene, toRGBA } from '$lib/sims/convolution';
  import { sfx } from '$lib/sound';

  type Props = { tier: number; avatarColor: string; oncomplete: (m: Record<string, number>) => void };
  let { tier, avatarColor, oncomplete }: Props = $props();

  const img = scene();
  const scores = matchScores();
  const template = faceTemplate();
  const faces = SCENE_THINGS.filter((t) => t.kind === 'face');
  const S = 4; // screen pixels per scene pixel

  let threshold = $state(0.5);
  let tried = $state(new Set<number>([50]));
  let canvas = $state<HTMLCanvasElement | null>(null);
  let heat = $state<HTMLCanvasElement | null>(null);
  let tcanvas = $state<HTMLCanvasElement | null>(null);
  let done = false;
  // The starting threshold already shows one false alarm.
  let falseAlarmsSeen = grade(detect(scores, 0.5)).falseAlarms;
  let missesSeen = 0;

  const boxes = $derived(detect(scores, threshold));
  const g = $derived(grade(boxes));
  const matched = $derived(boxes.map((b) => faces.some((f) => Math.abs(f.x - b.x) <= 4 && Math.abs(f.y - b.y) <= 4)));
  const missed = $derived(faces.filter((f) => !boxes.some((b) => Math.abs(f.x - b.x) <= 4 && Math.abs(f.y - b.y) <= 4)));

  const message = $derived.by(() => {
    if (g.found === g.faces && g.falseAlarms === 0)
      return { mood: 'cheer', text: `Every face boxed and nothing else, at a threshold of ${threshold.toFixed(2)}. Real detectors are tuned the same way, on test photos.` };
    if (g.falseAlarms > 0 && g.missed === 0)
      return { mood: 'think', text: `All ${g.faces} faces found, but ${g.falseAlarms} false alarm${g.falseAlarms > 1 ? 's' : ''}. Things that look a bit like a face score high too. Try a stricter (higher) threshold.` };
    if (g.missed > 0 && g.falseAlarms === 0)
      return { mood: 'think', text: `No false alarms, but ${g.missed} face${g.missed > 1 ? 's' : ''} missed: faces that differ from the filter score lower. Try a lower threshold.` };
    return { mood: 'oops', text: `${g.missed} missed and ${g.falseAlarms} false alarm${g.falseAlarms === 1 ? '' : 's'}. Move the threshold and watch both numbers.` };
  });

  function paint(c: HTMLCanvasElement | null, w: number, h: number, data: Uint8ClampedArray) {
    const ctx = c?.getContext('2d');
    if (!ctx) return;
    const id = ctx.createImageData(w, h);
    id.data.set(data);
    ctx.putImageData(id, 0, 0);
  }

  $effect(() => {
    paint(canvas, SCENE_W, SCENE_H, toRGBA(img));
    paint(tcanvas, FACE, FACE, toRGBA(template));
    // Score map: bright where the window looks like the filter (scores below 0 are black).
    const d = new Uint8ClampedArray(scores.w * scores.h * 4);
    for (let i = 0; i < scores.data.length; i++) {
      const v = Math.max(0, scores.data[i]);
      d[i * 4] = 255 * v;
      d[i * 4 + 1] = 200 * v * v;
      d[i * 4 + 2] = 60 * v;
      d[i * 4 + 3] = 255;
    }
    paint(heat, scores.w, scores.h, d);
  });

  function changed(e: Event) {
    threshold = Number((e.currentTarget as HTMLInputElement).value);
    tried = new Set([...tried, Math.round(threshold * 100)]);
    const more = g.falseAlarms > falseAlarmsSeen || g.missed > missesSeen;
    falseAlarmsSeen = Math.max(falseAlarmsSeen, g.falseAlarms);
    missesSeen = Math.max(missesSeen, g.missed);
    if (g.found === g.faces && g.falseAlarms === 0 && !done) {
      done = true;
      sfx.fanfare();
      oncomplete({ perfect: 1, thresholdsTried: tried.size, falseAlarmsSeen, missesSeen });
    } else if (done && more) {
      // Exploring after finishing still counts (for badges).
      oncomplete({ perfect: 1, thresholdsTried: tried.size, falseAlarmsSeen, missesSeen });
    }
  }
</script>

<div class="det tier-{tier}">
  <section class="scene card">
    <p class="eyebrow">Scene · {SCENE_W} × {SCENE_H} pixels · {boxes.length} box{boxes.length === 1 ? '' : 'es'}</p>
    <div class="wrap" style="width: {SCENE_W * S}px; aspect-ratio: {SCENE_W} / {SCENE_H}">
      <canvas bind:this={canvas} width={SCENE_W} height={SCENE_H} aria-hidden="true"></canvas>
      <svg viewBox="0 0 {SCENE_W} {SCENE_H}" role="img" aria-label="{g.found} of {g.faces} faces boxed, {g.falseAlarms} false alarms">
        {#each missed as f (f.x)}
          <rect x={f.x} y={f.y} width={FACE} height={FACE} class="miss" />
        {/each}
        {#each boxes as b, i (b.x * 1000 + b.y)}
          <rect x={b.x} y={b.y} width={FACE} height={FACE} class={['box', matched[i] ? 'hit' : 'false']} />
          <text x={b.x + 0.5} y={b.y - 1} class="tag">{matched[i] ? '✓' : '✗'} {b.score.toFixed(2)}</text>
        {/each}
      </svg>
    </div>
    <p class="key"><span class="k hit"></span> face found <span class="k false"></span> false alarm <span class="k miss"></span> face missed</p>
  </section>

  <section class="side">
    <div class="row">
      <div class="card mini">
        <p class="eyebrow">Face filter · 15 × 15</p>
        <canvas class="tpl" bind:this={tcanvas} width={FACE} height={FACE} aria-hidden="true"></canvas>
      </div>
      <div class="card mini">
        <p class="eyebrow">Match score map</p>
        <canvas class="heat" bind:this={heat} width={scores.w} height={scores.h} aria-hidden="true"></canvas>
        <p class="tiny">Bright = face-like (score near 1)</p>
      </div>
    </div>

    <div class="card ctl">
      <label class="slider">
        <span>Threshold: boxes need a score of at least <b class="mono">{threshold.toFixed(2)}</b></span>
        <input type="range" min="0.3" max="0.95" step="0.01" value={threshold} oninput={changed} aria-label="Detection threshold" />
        <span class="ends"><span>0.30 lenient</span><span>strict 0.95</span></span>
      </label>
      <div class="counts">
        <span class="count"><b class="mono">{g.found}/{g.faces}</b> faces found</span>
        <span class="count"><b class="mono">{g.falseAlarms}</b> false alarms</span>
        <span class="count"><b class="mono">{g.missed}</b> missed</span>
      </div>
    </div>

    <div class="say">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p class="say-text" aria-live="polite">{message.text}</p>
    </div>
  </section>
</div>

<style>
  .det {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .scene {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .eyebrow {
    margin: 0;
  }
  .wrap {
    position: relative;
    max-width: 100%;
  }
  .wrap canvas,
  .wrap svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  canvas {
    image-rendering: pixelated;
    border-radius: 6px;
  }
  .box {
    fill: none;
    stroke-width: 0.8;
  }
  .box.hit {
    stroke: var(--mint);
  }
  .box.false {
    stroke: var(--rose);
    stroke-dasharray: 2 1.2;
  }
  .miss {
    fill: none;
    stroke: var(--sun);
    stroke-width: 0.6;
    stroke-dasharray: 0.8 0.8;
  }
  .tag {
    font-family: var(--font-mono);
    font-size: 4px;
    fill: #fff;
    paint-order: stroke;
    stroke: #000;
    stroke-width: 0.8px;
  }
  .key {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .k {
    width: 14px;
    height: 10px;
    border: 2px solid;
    margin-left: 6px;
  }
  .k.hit {
    border-color: var(--mint);
  }
  .k.false {
    border-color: var(--rose);
    border-style: dashed;
  }
  .k.miss {
    border-color: var(--sun);
    border-style: dotted;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .row {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 10px;
  }
  .mini {
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .tpl {
    width: 90px;
    height: 90px;
  }
  .heat {
    width: 100%;
    max-width: 230px;
    aspect-ratio: 114 / 58;
  }
  .tiny {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .ctl {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .slider {
    display: grid;
    gap: 4px;
    font-size: var(--fs-small);
  }
  input[type='range'] {
    width: 100%;
    height: 44px;
    accent-color: var(--primary);
  }
  .ends {
    display: flex;
    justify-content: space-between;
    font-family: var(--font-mono);
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .counts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .count {
    padding: 6px 8px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font-size: var(--fs-tiny);
    text-align: center;
  }
  .count b {
    display: block;
    font-size: var(--fs-h3);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .say-text {
    margin: 0;
    flex: 1;
    padding: 8px 12px;
    border-radius: var(--radius);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    font-size: var(--fs-small);
    line-height: 1.35;
  }

  /* iPad held upright: the scene above the filter, threshold and results. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .det {
      grid-template-columns: minmax(0, 1fr);
    }
    .det > :first-child {
      justify-self: center;
    }
  }
</style>
