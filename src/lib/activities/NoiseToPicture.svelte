<!--
  Noise to Picture (World 8), clearly labelled "a picture-making demo". A picture
  drawn in code starts hidden under soft static. Each clean-up step (slider or button)
  removes some static and sharpens the shapes, from fuzzy dots to blurry blobs to a
  clear picture, which is the idea behind many picture-making AIs. The static is fixed
  (seeded) and soft, so nothing flashes. Done when the last step is reached.

  props: { scenes?: ('house' | 'cat')[], steps?: number, seed?: number }
  metrics: { pictures, steps }   // pictures: how many were cleaned up all the way
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { SCENES, denoiseFrame, noisePixels, scenePixels, type SceneKind } from '$lib/sims/denoise';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  const W = 480;
  const H = 320;
  const NAMES: Record<SceneKind, string> = { house: 'a house, a tree and the sun', cat: 'a cat face' };

  // svelte-ignore state_referenced_locally
  const cfg = {
    scenes: (Array.isArray(props.scenes) ? props.scenes.filter((s: string) => SCENES.includes(s as SceneKind)) : []) as SceneKind[],
    steps: Math.max(3, Math.round(Number(props.steps ?? 10))),
    seed: Number(props.seed ?? 8),
  };
  if (cfg.scenes.length === 0) cfg.scenes = ['house'];

  const pictures = new Map<SceneKind, Uint8ClampedArray>();
  const noises = new Map<SceneKind, Uint8ClampedArray>();
  const picture = (k: SceneKind) => pictures.get(k) ?? pictures.set(k, scenePixels(k, W, H)).get(k)!;
  const noise = (k: SceneKind, i: number) => noises.get(k) ?? noises.set(k, noisePixels(W, H, cfg.seed + i * 17)).get(k)!;

  let canvas = $state<HTMLCanvasElement | null>(null);
  let sceneIndex = $state(0);
  let step = $state(0);
  let cleaned = $state<SceneKind[]>([]);

  const scene = $derived(cfg.scenes[sceneIndex]);
  const atEnd = $derived(step >= cfg.steps);
  const bit = $derived.by(() => {
    const f = step / cfg.steps;
    if (step === 0) return { mood: 'think', text: 'This is just static: fuzzy dots. No picture yet!' };
    if (f < 0.35) return { mood: 'talk', text: 'Each step cleans up a little static.' };
    if (f < 0.7) return { mood: 'think', text: 'Blurry shapes! Can you guess what it is?' };
    if (!atEnd) return { mood: 'talk', text: 'Almost there. It gets clearer each step!' };
    return { mood: 'cheer', text: `Ta-da! It's ${NAMES[scene]}. Real AI tools learn shapes like these from lots of pictures.` };
  });

  $effect(() => {
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const frame = denoiseFrame(picture(scene), noise(scene, sceneIndex), W, H, step, cfg.steps);
    const img = ctx.createImageData(W, H);
    img.data.set(frame);
    ctx.putImageData(img, 0, 0);
  });

  $effect(() => {
    if (!atEnd || cleaned.includes(scene)) return;
    cleaned = [...cleaned, scene];
    sfx.fanfare();
    oncomplete({ pictures: cleaned.length, steps: cfg.steps });
  });

  function clean(by: number) {
    const next = Math.min(cfg.steps, Math.max(0, step + by));
    if (next === step) return;
    step = next;
    if (next < cfg.steps) sfx.pop();
  }

  function otherPicture() {
    sceneIndex = (sceneIndex + 1) % cfg.scenes.length;
    step = 0;
    sfx.pop();
  }
</script>

<div class="np tier-{tier}">
  <figure class="frame card">
    <span class="demo chip">🧪 A picture-making demo</span>
    <canvas bind:this={canvas} width={W} height={H} aria-hidden="true"></canvas>
    <figcaption class="visually-hidden">{atEnd ? `A clear picture of ${NAMES[scene]}` : `Static, cleaned up ${step} of ${cfg.steps} steps`}</figcaption>
  </figure>

  <section class="side">
    <div class="bit-row">
      <Bit size={tier === 1 ? 90 : 70} mood={bit.mood} color={avatarColor} upgraded={tier === 2} />
      <div class="say-live" aria-live="polite">{#key bit.text}<p class="say-text">{bit.text}</p>{/key}</div>
    </div>

    <label class="slider">
      <span class="s-label">Clean-up steps: <b>{step}</b> of {cfg.steps}</span>
      <input type="range" min="0" max={cfg.steps} step="1" bind:value={step} aria-label="Clean-up steps" />
    </label>

    <div class="buttons">
      <Button variant="secondary" class="back-step" onclick={() => clean(-1)} disabled={step === 0}>◀ Back</Button>
      <Button variant="sun" size="lg" class="clean-step" onclick={() => clean(1)} disabled={atEnd}>Clean up ✨</Button>
    </div>

    {#if atEnd && cfg.scenes.length > 1}
      <Button variant="secondary" class="other-picture" onclick={otherPicture}>🖼️ Try another picture</Button>
    {/if}
    <p class="note">The demo hides a picture drawn in code. Real AI tools learn to make new ones.</p>
  </section>
</div>

<style>
  .np {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 24px;
    align-items: center;
  }
  .frame {
    position: relative;
    margin: 0;
    padding: 14px;
  }
  canvas {
    display: block;
    width: 480px;
    max-width: 100%;
    height: auto;
    border-radius: var(--radius);
    background: var(--surface-2);
  }
  .demo {
    position: absolute;
    top: 24px;
    left: 24px;
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--shadow-sm);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .bit-row {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 110px;
  }
  .say-live {
    flex: 1;
    min-width: 0;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .slider {
    display: grid;
    gap: 6px;
    font-family: var(--font-heading);
  }
  input[type='range'] {
    width: 100%;
    height: 34px;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .buttons {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }
  .note {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* iPad held upright: the picture above the controls. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .np {
      grid-template-columns: minmax(0, 1fr);
    }
    .np > :first-child {
      justify-self: center;
    }
  }
</style>
