<!--
  Pixel Zoom: a picture drawn in code looks smooth from far away. Zooming in shows the
  tiny squares (pixels) it is really made of, and then the number inside each square:
  to a computer, the picture is a grid of numbers. Done once zoomed all the way in.

  props: {
    picture?: 'apple' | 'fish' | 'cat',      // default 'apple' (see $lib/sims/pixels)
    pictures?: string[],                     // offer several pictures to switch between
    numbers?: 'colour' | 'light'             // colour numbers (default) or brightness 0–9
  }
  metrics: { zoom, pictures }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import { brightness, inkFor, PICTURES, pictureGrid, type PixelArt } from '$lib/sims/pixels';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const names: string[] = (props.pictures ?? [props.picture ?? 'apple']).filter((n: string) => n in PICTURES);
  if (!names.length) names.push('apple');
  // svelte-ignore state_referenced_locally
  const light: boolean = props.numbers === 'light';

  const MAX = 6;
  const ICONS: Record<string, string> = { apple: '🍎', fish: '🐟', cat: '🐱' };
  const VIEW = 380;

  let which = $state(names[0]);
  let zoom = $state(1);
  const art: PixelArt = $derived(PICTURES[which]);
  const grid = $derived(pictureGrid(art));
  const n = $derived(art.size);

  /** Keeps the zoomed-in view inside the picture. */
  const clampTo = (v: number, z: number) => Math.min(n - n / (2 * z), Math.max(n / (2 * z), v));
  const fx = $derived(clampTo(art.focus[0], zoom));
  const fy = $derived(clampTo(art.focus[1], zoom));
  const transform = $derived(`translate(${n / 2}px, ${n / 2}px) scale(${zoom}) translate(${-fx}px, ${-fy}px)`);

  const smooth = $derived(Math.max(0, Math.min(1, 2 - zoom)));
  const showGrid = $derived(zoom >= 2.5);
  const showNumbers = $derived(zoom >= 3.5);
  const numberOf = (c: number) => (light ? brightness(art.palette[c].color) : c);

  let seen = $state<Set<string>>(new Set());
  let reported = 0;

  const message = $derived(
    zoom >= MAX
      ? { mood: 'cheer', text: `To a computer, ${art.label} is just a grid of numbers!` }
      : showNumbers
        ? { mood: 'talk', text: light ? 'Each pixel has a number: how light it is. 0 is dark, 9 is light.' : 'Each pixel has a number. The number means a colour.' }
        : showGrid
          ? { mood: 'talk', text: "Look! It's made of tiny squares called pixels." }
          : zoom > 1
            ? { mood: 'think', text: 'Keep zooming. What do you see?' }
            : { mood: 'talk', text: 'From far away, the picture looks smooth.' },
  );

  $effect(() => {
    if (zoom >= MAX && !seen.has(which)) {
      seen = new Set([...seen, which]);
      sfx.chime();
      if (reported === 0 || seen.size > reported) {
        reported = seen.size;
        oncomplete({ zoom: MAX, pictures: seen.size });
      }
    }
  });

  function zoomBy(d: number) {
    zoom = Math.max(1, Math.min(MAX, Math.round(zoom + d)));
    sfx.pop();
  }

  function pick(name: string) {
    which = name;
    zoom = 1;
    sfx.pop();
  }
</script>

<div class="pixel-zoom tier-{tier}" data-zoom={zoom >= MAX ? 'max' : 'less'}>
  <div class="viewer card">
    <Fit>
      <div class="view" style="width: {VIEW}px; height: {VIEW}px; background: {art.palette[0].color}">
        <svg viewBox="0 0 {n} {n}" width={VIEW} height={VIEW} role="img" aria-label="A picture of {art.label}, zoomed in {zoom} times">
          <g style="transform: {transform}" class="zoomer">
            <g shape-rendering="crispEdges">
              {#each grid as row, y}
                {#each row as c, x}
                  <rect {x} {y} width="1.02" height="1.02" fill={art.palette[c].color} />
                {/each}
              {/each}
            </g>
            {#if smooth > 0}
              <g class="smooth" style="opacity: {smooth}">
                <rect x="0" y="0" width={n} height={n} fill={art.palette[0].color} />
                {#each art.shapes as s}
                  {#if 'circle' in s}
                    <circle cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} fill={art.palette[s.c].color} />
                  {:else if 'ellipse' in s}
                    <ellipse cx={s.ellipse[0]} cy={s.ellipse[1]} rx={s.ellipse[2]} ry={s.ellipse[3]} fill={art.palette[s.c].color} />
                  {:else if 'rect' in s}
                    <rect x={s.rect[0]} y={s.rect[1]} width={s.rect[2]} height={s.rect[3]} fill={art.palette[s.c].color} />
                  {:else}
                    <polygon points={s.poly.map((p) => p.join(',')).join(' ')} fill={art.palette[s.c].color} />
                  {/if}
                {/each}
              </g>
            {/if}
            {#if showGrid}
              <g class="lines">
                {#each Array(n + 1) as _, i}
                  <line x1={i} y1="0" x2={i} y2={n} vector-effect="non-scaling-stroke" />
                  <line x1="0" y1={i} x2={n} y2={i} vector-effect="non-scaling-stroke" />
                {/each}
              </g>
            {/if}
            {#if showNumbers}
              <g class="numbers" style="opacity: {Math.min(1, (zoom - 3.5) * 2 + 0.3)}">
                {#each grid as row, y}
                  {#each row as c, x}
                    <text x={x + 0.5} y={y + 0.66} text-anchor="middle" font-size="0.46" fill={inkFor(art.palette[c].color)}>{numberOf(c)}</text>
                  {/each}
                {/each}
              </g>
            {/if}
          </g>
        </svg>
      </div>
    </Fit>
    <div class="zoom-bar">
      <button class="zoom-btn zoom-out" onclick={() => zoomBy(-1)} disabled={zoom <= 1} aria-label="Zoom out">−</button>
      <label class="slider">
        <span class="visually-hidden">Zoom</span>
        <input class="zoom-slider" type="range" min="1" max={MAX} step="0.25" bind:value={zoom} aria-label="Zoom" />
      </label>
      <button class="zoom-btn zoom-in" onclick={() => zoomBy(1)} disabled={zoom >= MAX} aria-label="Zoom in">+</button>
    </div>
  </div>

  <div class="side">
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>

    <div class={['legend', 'card', { dim: !showNumbers }]}>
      <p class="eyebrow">{light ? 'Light numbers' : 'Colour numbers'}</p>
      <ul>
        {#each art.palette as sw, i}
          <li>
            <span class="sw" style="background: {sw.color}"></span>
            <b class="mono">{light ? brightness(sw.color) : i}</b>
            <span>{sw.name}</span>
          </li>
        {/each}
      </ul>
    </div>

    {#if names.length > 1}
      <div class="pictures" role="group" aria-label="Pick a picture">
        {#each names as name}
          <button class={['pic', { on: which === name, seen: seen.has(name) }]} data-picture={name} aria-pressed={which === name} onclick={() => pick(name)}>
            <span class="emoji">{ICONS[name] ?? '🖼️'}</span>
            {#if seen.has(name)}<span class="seen-mark" aria-label="zoomed all the way">✓</span>{/if}
          </button>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .pixel-zoom {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 22px;
    align-items: start;
  }
  .viewer {
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: center;
  }
  .view {
    border-radius: var(--radius-sm);
    overflow: hidden;
    box-shadow: inset 0 0 0 var(--w-thin) var(--edge-quiet);
  }
  .view svg {
    display: block;
  }
  .zoomer {
    transform-origin: 0 0;
    transition: transform var(--dur) var(--ease-out);
  }
  .smooth {
    transition: opacity var(--dur);
  }
  .lines line {
    stroke: rgb(30 34 69 / 0.35);
    stroke-width: 1.5;
  }
  .numbers text {
    font-family: var(--font-mono);
    font-weight: 700;
    pointer-events: none;
  }
  .zoom-bar {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
  }
  .zoom-btn {
    flex: none;
    width: 64px;
    height: 64px;
    border: var(--w-line) solid var(--edge);
    border-radius: 50%;
    background: var(--surface-2);
    color: var(--ink);
    font-family: var(--font-heading);
    font-size: 34px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
  }
  .zoom-btn:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .slider {
    flex: 1;
  }
  input[type='range'] {
    width: 100%;
    height: 34px;
    accent-color: var(--primary);
    cursor: pointer;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: calc(var(--fs-body) * 1.04);
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }
  .legend {
    padding: 14px 18px;
    transition: opacity var(--dur);
  }
  .legend.dim .sw {
    opacity: 0.4;
  }
  .legend .eyebrow {
    margin: 0 0 8px;
  }
  .legend ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: var(--fs-small);
  }
  .sw {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    box-shadow: inset 0 0 0 var(--w-thin) var(--edge-quiet);
    flex: none;
  }
  .legend b {
    font-size: var(--fs-body);
  }
  .pictures {
    display: flex;
    gap: 12px;
  }
  .pic {
    position: relative;
    display: grid;
    place-items: center;
    width: 76px;
    height: 76px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-sm);
    background: var(--surface);
    cursor: pointer;
    font-size: 40px;
  }
  .pic.on {
    border-color: var(--primary);
    box-shadow: 0 0 0 4px var(--primary-soft);
  }
  .seen-mark {
    position: absolute;
    top: -8px;
    right: -8px;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--mint);
    color: var(--mint-ink);
    font-size: var(--fs-tiny);
    font-weight: 700;
  }
</style>
