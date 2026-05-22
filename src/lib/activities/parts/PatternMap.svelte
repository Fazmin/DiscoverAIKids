<!-- "Peek inside Bit's brain": every example as a dot placed by colour and shape. -->
<script lang="ts">
  import { features, fruitColor, type Example, type Fruit } from '$lib/sims/fruit';

  let { examples, mystery, neighbours = [] }: { examples: Example[]; mystery: Fruit | null; neighbours?: Fruit[] } = $props();

  const W = 340;
  const H = 230;
  const pad = { l: 46, r: 14, t: 14, b: 40 };
  const inset = 16; // keep dots off the edges and labels
  const sx = (v: number) => pad.l + inset + Math.min(1, Math.max(0, v)) * (W - pad.l - pad.r - 2 * inset);
  const sy = (v: number) => H - pad.b - inset - Math.min(1, Math.max(0, v / 0.65)) * (H - pad.t - pad.b - 2 * inset);
  const at = (f: Fruit) => {
    const [x, y] = features(f);
    return { x: sx(x), y: sy(y) };
  };
</script>

<svg viewBox="0 0 {W} {H}" class="map" role="img" aria-label="Bit's pattern map: fruit placed by colour and shape">
  <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} rx="12" class="area" />
  <!-- colour axis -->
  <defs>
    <linearGradient id="hue-axis">
      <stop offset="0" stop-color="hsl(4 78% 50%)" />
      <stop offset="0.45" stop-color="hsl(52 78% 50%)" />
      <stop offset="0.8" stop-color="hsl(95 78% 45%)" />
    </linearGradient>
  </defs>
  <rect x={pad.l} y={H - pad.b + 8} width={W - pad.l - pad.r} height="8" rx="4" fill="url(#hue-axis)" />
  <text x={pad.l + (W - pad.l - pad.r) / 2} y={H - 6} text-anchor="middle" class="label">colour</text>
  <text x="6" y={pad.t + 22} class="label small">long</text>
  <text x="6" y={H - pad.b - 12} class="label small">round</text>

  {#if mystery}
    {const m = $derived(at(mystery))}
    {#each neighbours as n (n.id)}
      {const p = $derived(at(n))}
      <line x1={m.x} y1={m.y} x2={p.x} y2={p.y} class="link" />
    {/each}
  {/if}

  {#each examples as e (e.fruit.id)}
    {const p = $derived(at(e.fruit))}
    {#if e.label === 'apple'}
      <circle cx={p.x} cy={p.y} r="8" fill={fruitColor(e.fruit)} class="dot" />
    {:else}
      <rect x={p.x - 11} y={p.y - 5} width="22" height="10" rx="5" fill={fruitColor(e.fruit)} class="dot" />
    {/if}
  {/each}

  {#if mystery}
    {const m = $derived(at(mystery))}
    <circle cx={m.x} cy={m.y} r="13" class="mystery" />
    <text x={m.x} y={m.y + 5} text-anchor="middle" class="q">?</text>
  {/if}
</svg>

<style>
  .map {
    width: 100%;
    height: auto;
    display: block;
  }
  .area {
    fill: var(--surface-2);
  }
  .label {
    fill: var(--ink-soft);
    font-family: var(--font-heading);
    font-size: 14px;
    font-weight: 600;
  }
  .small {
    font-size: 12px;
  }
  .dot {
    stroke: var(--surface);
    stroke-width: 2;
  }
  .link {
    stroke: var(--primary);
    stroke-width: 2;
    stroke-dasharray: 4 4;
    opacity: 0.8;
  }
  .mystery {
    fill: var(--primary);
    stroke: var(--surface);
    stroke-width: 3;
  }
  .q {
    fill: var(--primary-ink);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 16px;
  }
</style>
