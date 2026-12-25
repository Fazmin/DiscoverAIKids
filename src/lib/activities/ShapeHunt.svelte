<!--
  Shape Hunt: help Bit find the corners in a simple picture. Tap where two edges meet;
  each corner has a big, forgiving target. The "edge finder" switch shows the picture
  the way Bit's program sees it: only the lines where one colour changes to another
  (worked out from the picture's pixel numbers). Done when enough corners are found.

  props: {
    shapes?: Shape[],     // a scene in a 600 × 340 box (see SHAPE_SCENE in $lib/sims/pixels)
    goal?: number         // corners to find (default: all of them)
  }
  metrics: { found, misses, edgeView }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Fit from '$lib/components/Fit.svelte';
  import { cornersOf, edgeMap, inside, nearest, rasterize, SHAPE_SCENE, type Scene } from '$lib/sims/pixels';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const scene: Scene = Array.isArray(props.shapes) && props.shapes.length ? { ...SHAPE_SCENE, shapes: props.shapes } : SHAPE_SCENE;
  const W = scene.width;
  const H = scene.height;
  const CELL = 5;

  type Corner = { x: number; y: number; shape: number };
  const corners: Corner[] = scene.shapes.flatMap((s, si) => cornersOf(s).map(([x, y]) => ({ x, y, shape: si })));
  // svelte-ignore state_referenced_locally
  const goal: number = Math.min(props.goal ?? corners.length, corners.length);

  const edges = edgeMap(rasterize(scene.shapes, W / CELL, H / CELL, CELL));
  const edgeCells: [number, number][] = edges.flatMap((row, y) => row.flatMap((e, x) => (e ? [[x, y] as [number, number]] : [])));

  let found = $state<Set<number>>(new Set());
  let edgeView = $state(false);
  let usedEdges = false;
  let misses = 0;
  let done = $state(false);
  let message = $state({ mood: 'talk', text: 'Corners are where two straight edges meet. Can you find them?' });
  let missAt = $state<{ x: number; y: number; id: number } | null>(null);

  const shapeName = (si: number) => scene.shapes[si].name ?? 'shape';

  function foundCorner(i: number) {
    if (found.has(i)) {
      message = { mood: 'talk', text: 'You found that one already!' };
      return;
    }
    found = new Set([...found, i]);
    sfx.chime();
    const si = corners[i].shape;
    const mine = corners.filter((c) => c.shape === si).length;
    const got = [...found].filter((k) => corners[k].shape === si).length;
    if (found.size >= goal && !done) {
      done = true;
      sfx.fanfare();
      message = { mood: 'cheer', text: `You found ${found.size} corners! Edges and corners help AI spot shapes.` };
      oncomplete({ found: found.size, misses, edgeView: usedEdges ? 1 : 0 });
    } else if (got === mine) {
      message = { mood: 'cheer', text: `That ${shapeName(si)} has ${mine} corners. You found them all!` };
    } else {
      message = { mood: 'cheer', text: `A corner! ${found.size} found.` };
    }
  }

  function tapScene(e: MouseEvent) {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    const y = ((e.clientY - box.top) / box.height) * H;
    const near = nearest(
      corners.map((c) => [c.x, c.y]),
      x,
      y,
      46,
    );
    if (near >= 0) return foundCorner(near);
    misses += 1;
    missAt = { x, y, id: misses };
    sfx.soft();
    const round = scene.shapes.find((s) => ('circle' in s || 'ellipse' in s) && inside(s, x, y));
    message = round
      ? { mood: 'think', text: 'A circle has a smooth, round edge. It has no corners!' }
      : { mood: 'think', text: 'No corner here. Look for a point where two edges meet.' };
  }

  function toggleEdges() {
    edgeView = !edgeView;
    sfx.pop();
    if (edgeView) {
      usedEdges = true;
      message = { mood: 'talk', text: 'This is how I find edges: lines where one colour changes to another.' };
    } else {
      message = { mood: 'talk', text: 'Back to colours. The corners are in the same places!' };
    }
  }

  const fill = (c: number) => scene.palette[c]?.color ?? '#cccccc';
</script>

<div class="shape-hunt tier-{tier}" data-done={done ? 'yes' : 'no'}>
  <div class="scene-card card">
    <Fit>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class={['scene', { edges: edgeView }]} style="width: {W}px; height: {H}px" onclick={tapScene}>
        <svg viewBox="0 0 {W} {H}" width={W} height={H} role="img" aria-label={edgeView ? 'The picture as edges only' : 'A picture made of shapes'}>
          {#if edgeView}
            <rect class="edge-bg" x="0" y="0" width={W} height={H} />
            <g class="edge-lines">
              {#each edgeCells as [x, y]}<rect x={x * CELL} y={y * CELL} width={CELL} height={CELL} />{/each}
            </g>
          {:else}
            <rect x="0" y="0" width={W} height={H} fill={fill(0)} />
            {#each scene.shapes as s}
              {#if 'circle' in s}
                <circle cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} fill={fill(s.c)} />
              {:else if 'ellipse' in s}
                <ellipse cx={s.ellipse[0]} cy={s.ellipse[1]} rx={s.ellipse[2]} ry={s.ellipse[3]} fill={fill(s.c)} />
              {:else if 'rect' in s}
                <rect x={s.rect[0]} y={s.rect[1]} width={s.rect[2]} height={s.rect[3]} fill={fill(s.c)} />
              {:else}
                <polygon points={s.poly.map((p) => p.join(',')).join(' ')} fill={fill(s.c)} />
              {/if}
            {/each}
          {/if}
          {#if missAt}
            {#key missAt.id}<circle class="miss" cx={missAt.x} cy={missAt.y} r="16" />{/key}
          {/if}
        </svg>
        {#each corners as c, i}
          <button
            class={['corner-spot', { found: found.has(i) }]}
            data-corner={i}
            style="left: {c.x - 32}px; top: {c.y - 32}px"
            aria-label={found.has(i) ? `Corner ${i + 1}, found` : `Corner ${i + 1}`}
            aria-pressed={found.has(i)}
            onclick={(e) => {
              e.stopPropagation();
              foundCorner(i);
            }}
          >
            {#if found.has(i)}<span class="mark" aria-hidden="true">✓</span>{/if}
          </button>
        {/each}
      </div>
    </Fit>
  </div>

  <div class="side">
    <div class="count card">
      <span class="emoji big">📐</span>
      <p><b>{found.size}</b> of {goal} corners</p>
    </div>
    <button class={['edge-toggle', { on: edgeView }]} aria-pressed={edgeView} onclick={toggleEdges}>
      <span class="emoji">🔍</span>
      <span>Edge finder: <b>{edgeView ? 'on' : 'off'}</b></span>
    </button>
    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>
</div>

<style>
  .shape-hunt {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 22px;
    align-items: start;
  }
  .scene-card {
    padding: 14px;
  }
  .scene {
    position: relative;
    border-radius: var(--radius-sm);
    overflow: hidden;
    cursor: pointer;
    box-shadow: inset 0 0 0 var(--w-thin) var(--edge-quiet);
  }
  .scene svg {
    display: block;
  }
  .edge-bg {
    fill: var(--surface);
  }
  .edge-lines rect {
    fill: var(--ink);
  }
  .miss {
    fill: none;
    stroke: var(--rose);
    stroke-width: 4;
    animation: pop-in var(--dur) var(--ease-spring) both;
    transform-box: fill-box;
    transform-origin: center;
  }
  .corner-spot {
    position: absolute;
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    padding: 0;
    border: 3px dashed transparent;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
  }
  .corner-spot:hover {
    border-color: color-mix(in srgb, var(--ink) 25%, transparent);
  }
  .corner-spot.found {
    border: none;
  }
  .mark {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--mint);
    color: var(--mint-ink);
    font-weight: 700;
    box-shadow: 0 0 0 4px var(--surface);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .count {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 18px;
  }
  .count p {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--fs-h3);
  }
  .big {
    font-size: 44px;
  }
  .edge-toggle {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 72px;
    padding: 8px 18px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-heading);
    font-size: var(--fs-body);
    cursor: pointer;
  }
  .edge-toggle .emoji {
    font-size: 32px;
  }
  .edge-toggle.on {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* iPad held upright: the picture above the tools. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .shape-hunt {
      grid-template-columns: minmax(0, 1fr);
    }
    .shape-hunt > :first-child {
      justify-self: center;
    }
  }
</style>
