<!--
  Filter Studio (Lab 6). Slide a 3 × 3 convolution kernel over a picture drawn in code
  and watch the output. Pick a preset (blur, sharpen, edge x, edge y, outline) or type
  your own numbers, and pick any pixel to see exactly how its output is worked out:
  nine products, their sum, then the divisor.

  Modes:
  - explore: try kernels and inspect pixels.
  - custom:  build your own kernel to meet edge challenges, judged on the stripes picture
             (up-and-down bars on the left, side-to-side bars on the right).
  - detect:  slide a 15 × 15 "face filter" over a scene and choose a threshold
             (template matching, the idea behind early face detectors). See parts/FilterStudio-Detect.svelte.

  props: { mode?: 'explore' | 'custom' | 'detect',
           pictures?: ('house' | 'cat' | 'stripes' | 'night')[],   // explore/custom (default: all four)
           need?: number,                                          // explore: kernels to try (default 4)
           challenges?: ('vertical' | 'horizontal')[] }            // custom (default: both)
  metrics: explore { kernelsTried, inspected }
           custom  { customBuilt, edits }
           detect  { perfect, thresholdsTried, falseAlarmsSeen, missesSeen }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import {
    KERNELS,
    KERNEL_KEYS,
    PICTURES,
    PICTURE_KEYS,
    SIZE,
    autoDivisor,
    challengeScore,
    convolve,
    isEdgeKernel,
    meetsChallenge,
    picture,
    pixelWork,
    shown,
    toRGBA,
    type Challenge,
    type KernelKey,
    type PictureKey,
  } from '$lib/sims/convolution';
  import { sfx } from '$lib/sound';
  import Detect from './parts/FilterStudio-Detect.svelte';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const mode: 'explore' | 'custom' | 'detect' = ['custom', 'detect'].includes(props.mode) ? props.mode : 'explore';
  // svelte-ignore state_referenced_locally
  const pics: PictureKey[] = (Array.isArray(props.pictures) ? props.pictures.filter((p: string) => PICTURE_KEYS.includes(p as PictureKey)) : []).length
    ? props.pictures.filter((p: string) => PICTURE_KEYS.includes(p as PictureKey))
    : PICTURE_KEYS;
  // svelte-ignore state_referenced_locally
  const need = Math.max(2, Math.min(KERNEL_KEYS.length + 1, Number(props.need ?? 4)));
  // svelte-ignore state_referenced_locally
  const challenges: Challenge[] = (Array.isArray(props.challenges) ? props.challenges.filter((c: string) => c === 'vertical' || c === 'horizontal') : []).length
    ? props.challenges.filter((c: string) => c === 'vertical' || c === 'horizontal')
    : ['vertical', 'horizontal'];

  const CH_TEXT: Record<Challenge, { title: string; goal: string; hint: string }> = {
    vertical: {
      title: 'Find the up-and-down edges',
      goal: 'Light up the left half (average output 60 or more) while the right stays under a third of that.',
      hint: 'An up-and-down edge is a change from left to right. Try negative numbers in one column and positive numbers in the opposite column.',
    },
    horizontal: {
      title: 'Find the side-to-side edges',
      goal: 'Light up the right half (average output 60 or more) while the left stays under a third of that.',
      hint: 'A side-to-side edge is a change from top to bottom. Try negative numbers in the top row and positive numbers in the bottom row.',
    },
  };

  type Choice = KernelKey | 'custom';
  let pic = $state<PictureKey>(mode === 'custom' ? 'stripes' : pics[0]);
  let choice = $state<Choice>(mode === 'custom' ? 'custom' : 'blur');
  let custom = $state<number[]>([0, 0, 0, 0, 1, 0, 0, 0, 0]);
  let px = $state(24);
  let py = $state(30);
  let tried = $state(new Set<Choice>(mode === 'custom' ? [] : ['blur']));
  let inspected = $state(0);
  let edits = 0;
  let met = $state(new Set<Challenge>());
  let chIndex = $state(0);
  let done = false;
  let message = $state({
    mood: 'talk',
    text:
      mode === 'custom'
        ? 'Type numbers into the kernel. The meters show how strongly it fires on each half of the stripes.'
        : 'Each output pixel is the input pixel and its 8 neighbours, multiplied by the kernel and added up. Pick a kernel!',
  });

  let inCanvas = $state<HTMLCanvasElement | null>(null);
  let outCanvas = $state<HTMLCanvasElement | null>(null);

  const kernel = $derived(choice === 'custom' ? custom : KERNELS[choice].k);
  const div = $derived(choice === 'custom' ? autoDivisor(custom) : KERNELS[choice].div);
  const edge = $derived(isEdgeKernel(kernel));
  const img = $derived(picture(pic));
  const out = $derived(convolve(img, kernel, div));
  const work = $derived(pixelWork(img, kernel, div, px, py));
  const meter = $derived(mode === 'custom' ? challengeScore(custom) : { left: 0, right: 0 });
  const current = $derived(challenges[Math.min(chIndex, challenges.length - 1)]);

  function draw(c: HTMLCanvasElement | null, data: Uint8ClampedArray) {
    const ctx = c?.getContext('2d');
    if (!ctx) return;
    const id = ctx.createImageData(SIZE, SIZE);
    id.data.set(data);
    ctx.putImageData(id, 0, 0);
  }
  $effect(() => draw(inCanvas, toRGBA(img)));
  $effect(() => draw(outCanvas, toRGBA(out, edge)));

  function finish(metrics: Record<string, number>) {
    if (done) return;
    done = true;
    sfx.fanfare();
    oncomplete(metrics);
  }

  function checkExplore() {
    if (mode !== 'explore') return;
    if (tried.size >= need && inspected > 0) {
      finish({ kernelsTried: tried.size, inspected });
      message = { mood: 'cheer', text: 'You have seen how a kernel turns one picture into another. Neural networks learn kernels like these by themselves.' };
    } else if (tried.size >= need) message = { mood: 'think', text: 'Now pick a pixel (click a picture or use the arrows) and read how its output was worked out.' };
  }

  function pickKernel(k: Choice) {
    choice = k;
    tried = new Set([...tried, k]);
    sfx.pop();
    const about = k === 'custom' ? 'Your own kernel: type any whole numbers from −9 to 9.' : KERNELS[k].about;
    message = { mood: 'talk', text: `${k === 'custom' ? 'Custom' : KERNELS[k].name}: ${about}${isEdgeKernel(k === 'custom' ? custom : KERNELS[k].k) ? ' Its numbers add up to 0, so flat areas turn black.' : ''}` };
    checkExplore();
  }

  function pickPicture(p: PictureKey) {
    pic = p;
    sfx.pop();
  }

  function select(x: number, y: number) {
    px = Math.max(0, Math.min(SIZE - 1, x));
    py = Math.max(0, Math.min(SIZE - 1, y));
    inspected += 1;
    checkExplore();
  }

  function clickPicture(e: MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    select(Math.floor(((e.clientX - r.left) / r.width) * SIZE), Math.floor(((e.clientY - r.top) / r.height) * SIZE));
  }

  function setCell(i: number, raw: string) {
    const v = Math.round(Number(raw));
    if (!Number.isFinite(v)) return;
    const next = [...custom];
    next[i] = Math.max(-9, Math.min(9, v));
    custom = next;
    edits += 1;
    if (choice !== 'custom') pickKernel('custom');
    if (mode === 'custom') judge();
  }

  function startFrom(k: number[]) {
    custom = [...k];
    edits += 1;
    sfx.pop();
    if (mode === 'custom') judge();
  }

  function judge() {
    const c = current;
    if (met.has(c) || !meetsChallenge(c, custom)) {
      if (!met.has(c) && edits > 0 && edits % 6 === 0) message = { mood: 'think', text: CH_TEXT[c].hint };
      return;
    }
    met = new Set([...met, c]);
    if (met.size === challenges.length) {
      message = { mood: 'cheer', text: 'Both edge finders built by hand! A convolutional network learns numbers like these from examples instead.' };
      finish({ customBuilt: met.size, edits });
    } else {
      sfx.chime();
      message = { mood: 'cheer', text: `Yes! ${CH_TEXT[c].title}: done. Your kernel fires ${Math.round(meter.left)} on the left and ${Math.round(meter.right)} on the right.` };
    }
  }

  function nextChallenge() {
    chIndex = Math.min(challenges.length - 1, chIndex + 1);
    custom = [0, 0, 0, 0, 1, 0, 0, 0, 0];
    sfx.pop();
    message = { mood: 'talk', text: CH_TEXT[challenges[chIndex]].goal };
  }

  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const kname = (k: Choice) => (k === 'custom' ? 'Custom' : KERNELS[k].name);
  const left = $derived(Math.min(1, meter.left / 300));
  const right = $derived(Math.min(1, meter.right / 300));
</script>

{#if mode === 'detect'}
  <Detect {tier} {avatarColor} oncomplete={finish} />
{:else}
  <div class="fs tier-{tier}" data-mode={mode}>
    <section class="pane card">
      <p class="eyebrow">Input · {SIZE} × {SIZE} pixels</p>
      <div class="pic">
        <canvas bind:this={inCanvas} width={SIZE} height={SIZE} onclick={clickPicture} aria-hidden="true"></canvas>
        <svg viewBox="0 0 {SIZE} {SIZE}" aria-hidden="true"><rect x={px - 1} y={py - 1} width="3" height="3" class="hl" /></svg>
      </div>
      {#if mode === 'explore'}
        <div class="pics" role="radiogroup" aria-label="Picture">
          {#each pics as p (p)}
            <button class={['pick', { on: pic === p }]} role="radio" aria-checked={pic === p} data-picture={p} onclick={() => pickPicture(p)}>
              <span class="emoji">{PICTURES[p].emoji}</span> {PICTURES[p].name}
            </button>
          {/each}
        </div>
      {:else}
        <p class="small">Left: up-and-down stripes · Right: side-to-side stripes</p>
      {/if}
    </section>

    <section class="pane card">
      <p class="eyebrow">Output · {kname(choice)}</p>
      <div class="pic">
        <canvas bind:this={outCanvas} width={SIZE} height={SIZE} onclick={clickPicture} aria-hidden="true"></canvas>
        <svg viewBox="0 0 {SIZE} {SIZE}" aria-hidden="true"><rect x={px} y={py} width="1" height="1" class="hl one" /></svg>
      </div>
      <div class="nudge" aria-label="Move the chosen pixel">
        <button class="arrow" aria-label="Pixel left" onclick={() => select(px - 1, py)}>◀</button>
        <button class="arrow" aria-label="Pixel up" onclick={() => select(px, py - 1)}>▲</button>
        <span class="mono xy">({px}, {py})</span>
        <button class="arrow" aria-label="Pixel down" onclick={() => select(px, py + 1)}>▼</button>
        <button class="arrow" aria-label="Pixel right" onclick={() => select(px + 1, py)}>▶</button>
      </div>
      <p class="small">{edge ? 'Numbers add to 0: brightness shows the size of each result (−200 shows as 200).' : 'Results below 0 show as black, above 255 as white.'}</p>
    </section>

    <section class="side">
      {#if mode === 'explore'}
        <div class="kernels" role="radiogroup" aria-label="Kernel">
          {#each [...KERNEL_KEYS, 'custom'] as k (k)}
            <button class={['kbtn', { on: choice === k, seen: tried.has(k as Choice) }]} role="radio" aria-checked={choice === k} data-kernel={k} onclick={() => pickKernel(k as Choice)}>
              {kname(k as Choice)}{tried.has(k as Choice) ? ' ✓' : ''}
            </button>
          {/each}
        </div>
      {:else}
        <div class="challenge card">
          <p class="eyebrow">Challenge {chIndex + 1} of {challenges.length}{met.has(current) ? ' · ✓ done' : ''}</p>
          <p class="ch-title">{CH_TEXT[current].title}</p>
          <p class="small">{CH_TEXT[current].goal}</p>
          <div class="meters">
            <span class="mlabel">Left half</span>
            <span class="track"><span class="fill l" style="width: {left * 100}%"></span></span>
            <span class="mono mval">{Math.round(meter.left)}</span>
            <span class="mlabel">Right half</span>
            <span class="track"><span class="fill r" style="width: {right * 100}%"></span></span>
            <span class="mono mval">{Math.round(meter.right)}</span>
          </div>
          {#if met.has(current) && chIndex < challenges.length - 1}
            <Button class="next-challenge" onclick={nextChallenge}>Next challenge ➜</Button>
          {/if}
        </div>
      {/if}

      <div class="kcard card">
        <div class="kcol">
          <p class="eyebrow">Kernel <span class="mono div">÷ {div}</span></p>
          <div class="kgrid" aria-label="Kernel numbers">
            {#each kernel as v, i (i)}
              {#if choice === 'custom'}
                <input class="kcell mono" type="number" min="-9" max="9" step="1" value={v} aria-label="Kernel row {Math.floor(i / 3) + 1}, column {(i % 3) + 1}" onchange={(e) => setCell(i, e.currentTarget.value)} />
              {:else}
                <span class={['kcell', 'mono', { neg: v < 0, pos: v > 0 }]}>{v}</span>
              {/if}
            {/each}
          </div>
          {#if choice === 'custom'}
            <div class="starts">
              <span class="tiny">Start from</span>
              <button class="start" onclick={() => startFrom([0, 0, 0, 0, 0, 0, 0, 0, 0])}>Zeros</button>
              <button class="start" onclick={() => startFrom([0, 0, 0, 0, 1, 0, 0, 0, 0])}>Identity</button>
            </div>
          {/if}
        </div>
        <div class="wcol">
          <p class="eyebrow">Output pixel ({px}, {py})</p>
          <div class="work" aria-label="Each input pixel times its kernel number">
            {#each work.patch as v, i (i)}
              <span class="wcell mono"><b>{fmt(v)}</b>×{kernel[i]}</span>
            {/each}
          </div>
          <p class="sum mono">sum {fmt(work.sum)} ÷ {div}<br />= {fmt(work.value)} → shows {shown(work.value, edge)}</p>
        </div>
      </div>

      <div class="say">
        <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
        <p class="say-text" aria-live="polite">{message.text}</p>
      </div>
      {#if mode === 'explore'}
        <p class="tiny progress">Kernels tried: <span class="mono">{tried.size}</span> of {need} · Pixels inspected: <span class="mono">{inspected}</span></p>
      {/if}
    </section>
  </div>
{/if}

<style>
  .fs {
    display: grid;
    grid-template-columns: 272px 272px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .pane {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .eyebrow {
    margin: 0;
  }
  .pic {
    position: relative;
    width: 248px;
    height: 248px;
  }
  canvas,
  .pic svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  canvas {
    image-rendering: pixelated;
    border-radius: var(--radius-sm);
    cursor: crosshair;
  }
  .pic svg {
    pointer-events: none;
  }
  .hl {
    fill: none;
    stroke: var(--sun);
    stroke-width: 0.35;
  }
  .hl.one {
    stroke-width: 0.3;
  }
  .pics {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .pick,
  .kbtn,
  .arrow,
  .start {
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-small);
    padding: 0 10px;
  }
  .pick.on,
  .kbtn.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .kbtn.seen:not(.on) {
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .nudge {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .arrow {
    min-width: 44px;
    padding: 0;
  }
  .xy {
    flex: 1;
    text-align: center;
    font-size: var(--fs-tiny);
  }
  .small {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    line-height: 1.35;
  }
  .tiny {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .kernels {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
  }
  .challenge {
    padding: 10px 14px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .kcard {
    padding: 10px 14px;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px;
  }
  .kcol,
  .wcol {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .kgrid {
    display: grid;
    grid-template-columns: repeat(3, 50px);
    gap: 4px;
  }
  .kcell {
    height: 44px;
    display: grid;
    place-items: center;
    border-radius: 8px;
    background: var(--surface-2);
    border: var(--w-thin) solid var(--edge-quiet);
    font-size: var(--fs-body);
    color: var(--ink);
    width: 50px;
    text-align: center;
    padding: 0;
  }
  .kcell.neg {
    background: color-mix(in srgb, var(--sky) 22%, var(--surface));
  }
  .kcell.pos {
    background: color-mix(in srgb, var(--coral) 22%, var(--surface));
  }
  input.kcell {
    background: var(--surface);
    border: 2px solid color-mix(in srgb, var(--accent) 55%, var(--line));
  }
  .div {
    margin-left: 6px;
    font-size: var(--fs-small);
    color: var(--ink);
    text-transform: none;
    letter-spacing: 0;
  }
  .starts {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .work {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px;
  }
  .wcell {
    font-size: 12.5px;
    height: 44px;
    display: grid;
    place-items: center;
    border-radius: 6px;
    background: var(--surface-2);
    white-space: nowrap;
    overflow: hidden;
  }
  .sum {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink);
    line-height: 1.4;
  }
  .ch-title {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .meters {
    display: grid;
    grid-template-columns: 74px 1fr 44px;
    gap: 4px 8px;
    align-items: center;
    font-size: var(--fs-tiny);
  }
  .track {
    height: 14px;
    border-radius: 7px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    transition: width var(--dur) var(--ease-out);
  }
  .fill.l {
    background: var(--coral);
  }
  .fill.r {
    background: var(--sky);
  }
  .mval {
    text-align: right;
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
  .progress {
    text-align: right;
  }

  /* iPad held upright: the two pictures side by side, the kernels below. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .fs {
      grid-template-columns: 272px 272px;
      justify-content: center;
    }
    .side {
      grid-column: 1 / -1;
    }
  }
</style>
