<!--
  Denoise Stepper (Lab 9), clearly labelled "a picture-making demo". Start from pure
  random noise and step through a diffusion sampler: at each step the "model" predicts
  the noise in the current image and removes a share of it. Three views: the current
  image, the predicted noise, and the model's current guess of the finished picture
  (blurry at first, sharp at the end). Choosing a different prompt steers the same
  starting noise to a different picture; "New noise" gives the same prompt a different
  picture. There is no trained network: the guesses come from pictures drawn in code
  ($lib/sims/diffusion), and the demo says so. Done when `goal` different prompts have
  been denoised all the way.

  props: {
    prompts?: ('boat' | 'mountains' | 'city' | 'balloon')[],   // default: all four
    steps?: number,        // clean-up steps, default 10
    seed?: number,         // starting noise, default 1
    goal?: number,         // prompts to finish, default 2 (or 1 with a single prompt)
    newNoise?: boolean     // show the "New noise" button (default true)
  }
  metrics: { prompts, seeds, pictures }   // distinct prompts finished, distinct noises finished, runs finished
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { IMG_H, IMG_W, PROMPTS, isPrompt, runDiffusion, toPixels, type Frame, type PromptId } from '$lib/sims/diffusion';
  import { sfx } from '$lib/sound';
  import { SvelteSet } from 'svelte/reactivity';
  import { runner } from './parts/motion';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const ids: PromptId[] = Array.isArray(props.prompts) && props.prompts.some(isPrompt) ? props.prompts.filter(isPrompt) : PROMPTS.map((p) => p.id);
  // svelte-ignore state_referenced_locally
  const T = Math.max(4, Math.min(20, Math.round(Number(props.steps ?? 10))));
  // svelte-ignore state_referenced_locally
  const goal = Math.max(1, Math.min(ids.length, Math.round(Number(props.goal ?? (ids.length > 1 ? 2 : 1)))));
  // svelte-ignore state_referenced_locally
  const allowNoise = props.newNoise !== false;
  // svelte-ignore state_referenced_locally
  let seed = $state(Math.max(1, Math.round(Number(props.seed ?? 1))));

  const textOf = (id: PromptId) => PROMPTS.find((p) => p.id === id)!.text;

  let prompt = $state<PromptId>(ids[0]);
  let k = $state(0);
  let running = $state(false);
  // svelte-ignore state_referenced_locally
  let frames = $state.raw<Frame[]>(runDiffusion(ids[0], seed, T));
  let line = $state(`Step 0 is pure random noise. The prompt is “${textOf(ids[0])}”. Press “Denoise one step”.`);
  let mood = $state('talk');
  const finishedPrompts = new SvelteSet<PromptId>();
  const finishedSeeds = new Set<number>();
  let pictures = 0;
  let done = $state(false);
  const runs = runner();

  let imageCanvas = $state<HTMLCanvasElement | null>(null);
  let noiseCanvas = $state<HTMLCanvasElement | null>(null);
  let guessCanvas = $state<HTMLCanvasElement | null>(null);

  const frame = $derived(frames[k]);
  const atEnd = $derived(k >= T);

  function paint(c: HTMLCanvasElement | null, data: Float32Array, kind: 'image' | 'noise') {
    const ctx = c?.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(IMG_W, IMG_H);
    img.data.set(toPixels(data, kind));
    ctx.putImageData(img, 0, 0);
  }

  $effect(() => {
    paint(imageCanvas, frame.image, 'image');
    // The predicted noise as it sits in the image (ε̂ times the noise level), so it fades away.
    paint(noiseCanvas, frame.noise.map((v) => v * frame.noiseLevel), 'noise');
    paint(guessCanvas, frame.guess, 'image');
  });

  function describe(step: number) {
    if (step === 0) return { mood: 'talk', text: `Pure random noise: every pixel is a random number. Its first guess for “${textOf(prompt)}” is only a blur of colours.` };
    if (step < T * 0.5) return { mood: 'think', text: `Step ${step}: it predicted the noise and removed a share of it. Big shapes and colours come first.` };
    if (step < T) return { mood: 'think', text: `Step ${step}: less noise is left each time, so its guesses can be sharper. Details come last.` };
    const more = finishedPrompts.size < goal ? ' Now pick a different prompt: the starting noise stays the same.' : allowNoise ? ' Try “New noise” to get a different picture for the same prompt.' : '';
    return { mood: 'cheer', text: `Done: “${textOf(prompt)}”.${more}` };
  }

  function show(step: number) {
    k = step;
    const d = describe(step);
    mood = d.mood;
    line = d.text;
    if (step >= T) finish();
  }

  function finish() {
    pictures += 1;
    const fresh = !finishedPrompts.has(prompt) || !finishedSeeds.has(seed);
    finishedPrompts.add(prompt);
    finishedSeeds.add(seed);
    if (fresh) sfx.chime();
    if (!done && finishedPrompts.size >= goal) {
      done = true;
      sfx.fanfare();
    }
    if (done) oncomplete({ prompts: finishedPrompts.size, seeds: finishedSeeds.size, pictures });
    const d = describe(T);
    line = d.text;
  }

  function stepBy(n: number) {
    if (running) return;
    const next = Math.max(0, Math.min(T, k + n));
    if (next === k) return;
    if (next < T) sfx.pop();
    show(next);
  }

  async function runAll() {
    if (running || atEnd) return;
    running = true;
    const run = runs.start();
    while (k < T) {
      if (!(await run.wait(320))) return;
      if (k + 1 < T) sfx.pop();
      show(k + 1);
    }
    running = false;
  }

  function restart(text: string) {
    runs.stop();
    running = false;
    frames = runDiffusion(prompt, seed, T);
    k = 0;
    mood = 'talk';
    line = text;
  }

  function choose(id: PromptId) {
    if (id === prompt) return;
    prompt = id;
    sfx.pop();
    restart(`Same starting noise, new prompt: “${textOf(id)}”. Step through and watch it steer somewhere else.`);
  }

  function newNoise() {
    seed += 1;
    sfx.pop();
    restart(`New starting noise (#${seed}). The same prompt will give a different picture.`);
  }

</script>

<div class="ds" data-step={k} data-done={done ? 'yes' : 'no'}>
  <section class="card main">
    <figure class="frame">
      <span class="chip demo">🧪 A picture-making demo</span>
      <canvas bind:this={imageCanvas} width={IMG_W} height={IMG_H} class="big" aria-hidden="true"></canvas>
      <figcaption class="visually-hidden">{atEnd ? `Finished picture: ${textOf(prompt)}` : `Noisy image after ${k} of ${T} steps`}</figcaption>
    </figure>
    <div class="progress">
      <span class="mono">step {k} / {T}</span>
      <input type="range" min="0" max={T} step="1" value={k} oninput={(e) => { if (!running) show(Number((e.target as HTMLInputElement).value)); }} aria-label="Denoising step" disabled={running} />
      <span class="mono">noise {Math.round(frame.noiseLevel * 100)}%</span>
    </div>
    <div class="buttons">
      <Button variant="secondary" class="back-step" onclick={() => stepBy(-1)} disabled={running || k === 0}>◀ Back</Button>
      <Button class="denoise-step" onclick={() => stepBy(1)} disabled={running || atEnd}>Denoise a step ▶</Button>
      <Button variant="secondary" class="run-all" onclick={runAll} disabled={running || atEnd}>Run all ⏩</Button>
    </div>
  </section>

  <section class="side">
    <div class="pair">
      <figure class="card mini">
        <figcaption class="eyebrow">Predicted noise</figcaption>
        <canvas bind:this={noiseCanvas} width={IMG_W} height={IMG_H} aria-hidden="true"></canvas>
        <p class="cap">The noise it thinks is in the image. Each step removes a share.</p>
      </figure>
      <figure class="card mini">
        <figcaption class="eyebrow">Its guess so far</figcaption>
        <canvas bind:this={guessCanvas} width={IMG_W} height={IMG_H} aria-hidden="true"></canvas>
        <p class="cap">Its guess of the finished picture: blurry at first, sharp at the end.</p>
      </figure>
    </div>

    <div class="card panel">
      <div class="panel-head">
        <p class="eyebrow">Prompt</p>
        {#if allowNoise}
          <span class="seed">
            <span class="mono">starting noise #{seed}</span>
            <Button variant="secondary" size="sm" class="new-noise" onclick={newNoise} disabled={running}>🎲 New noise</Button>
          </span>
        {/if}
      </div>
      <div class="prompts" role="radiogroup" aria-label="Prompt">
        {#each ids as id}
          <button class={['prompt', `p-${id}`, { on: prompt === id, finished: finishedPrompts.has(id) }]} role="radio" aria-checked={prompt === id} disabled={running} onclick={() => choose(id)}>
            {#if finishedPrompts.has(id)}<span aria-hidden="true">✓&nbsp;</span>{/if}{textOf(id)}
          </button>
        {/each}
      </div>
    </div>

    <div class="status">
      <Bit size={tier === 1 ? 70 : 54} {mood} color={avatarColor} upgraded={tier === 2} />
      <p class="line" aria-live="polite">{line}</p>
    </div>
  </section>
  <p class="honest">Demo only: the “model” here is a cheat sheet of pictures drawn in code. A real diffusion model learns to predict noise from millions of pictures.</p>
</div>

<style>
  .ds {
    display: grid;
    grid-template-columns: minmax(0, 0.88fr) minmax(0, 1fr);
    gap: 14px 16px;
    align-items: start;
  }
  .main {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .frame {
    position: relative;
    margin: 0;
  }
  canvas {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 160 / 104;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    image-rendering: auto;
  }
  .demo {
    position: absolute;
    top: 8px;
    left: 8px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--pop-sm);
    font-size: var(--fs-tiny);
  }
  .progress {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 10px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  input[type='range'] {
    width: 100%;
    height: 30px;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .mini {
    margin: 0;
    padding: 8px 10px;
  }
  .mini .eyebrow {
    margin: 0 0 4px;
  }
  .cap {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--ink-soft);
    line-height: 1.3;
  }
  .panel {
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .panel .eyebrow {
    margin: 0;
  }
  .prompts {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
  }
  .prompt {
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-pill);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-small);
  }
  .prompt.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .seed {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .status {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .line {
    margin: 0;
  }
  .honest {
    grid-column: 1 / -1;
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
</style>
