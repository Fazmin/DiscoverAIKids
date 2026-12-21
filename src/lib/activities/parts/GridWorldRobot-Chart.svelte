<!--
  GridWorldRobot's "reward per episode" chart: one dot per finished episode (the most
  recent ones), a moving-average line, and labelled axes with mono numbers.
-->
<script lang="ts">
  import { movingAverage } from '$lib/sims/qlearning';

  let { history, version = 0, windowSize = 20, maxShown = 300 }: { history: number[]; version?: number; windowSize?: number; maxShown?: number } = $props();

  const W = 560;
  const H = 138;
  const L = 46;
  const R = 12;
  const T = 12;
  const B = 32;

  const shown = $derived.by(() => {
    void version;
    const start = Math.max(0, history.length - maxShown);
    const avg = movingAverage(history, windowSize).slice(start);
    return { start, values: history.slice(start), avg };
  });

  const range = $derived.by(() => {
    const vals = shown.values;
    if (!vals.length) return { lo: -10, hi: 10 };
    let lo = Math.min(0, ...vals);
    let hi = Math.max(0, ...vals);
    if (hi - lo < 2) {
      hi += 1;
      lo -= 1;
    }
    const pad = (hi - lo) * 0.08;
    return { lo: Math.floor(lo - pad), hi: Math.ceil(hi + pad) };
  });

  const n = $derived(Math.max(shown.values.length, 2));
  const x = (i: number) => L + (i / (n - 1)) * (W - L - R);
  const y = (v: number) => T + ((range.hi - v) / (range.hi - range.lo)) * (H - T - B);
  const avgPath = $derived(shown.avg.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' '));
  const first = $derived(shown.start + 1);
  const lastEp = $derived(shown.start + shown.values.length);
  const latestAvg = $derived(shown.avg.at(-1));
</script>

<svg class="gw-chart" viewBox="0 0 {W} {H}" role="img" aria-label="Reward per episode. {history.length} episodes so far{latestAvg !== undefined ? `; recent average ${latestAvg.toFixed(1)}` : ''}.">
  <rect x={L} y={T} width={W - L - R} height={H - T - B} rx="6" class="bg" />
  <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} class="zero" />
  {#each [range.hi, 0, range.lo] as v}
    <text x={L - 6} y={y(v) + 4} text-anchor="end" class="tick">{v}</text>
  {/each}
  {#each shown.values as v, i}
    <circle cx={x(i)} cy={y(v)} r="2.2" class="dot" />
  {/each}
  {#if shown.values.length > 1}<path d={avgPath} class="avg" />{/if}
  {#if shown.values.length}
    <text x={L} y={H - B + 15} class="tick">{first}</text>
    <text x={W - R} y={H - B + 15} text-anchor="end" class="tick">{lastEp}</text>
  {:else}
    <text x={(L + W - R) / 2} y={(T + H - B) / 2} text-anchor="middle" class="empty">No episodes yet</text>
  {/if}
  <text x={(L + W - R) / 2} y={H - 4} text-anchor="middle" class="axis">episode →</text>
  <text x="11" y={(T + H - B) / 2} text-anchor="middle" class="axis" transform="rotate(-90 11 {(T + H - B) / 2})">total reward</text>
</svg>

<style>
  .gw-chart {
    width: 100%;
    height: auto;
    display: block;
  }
  .bg {
    fill: var(--surface-2);
  }
  .zero {
    stroke: var(--ink-faint);
    stroke-dasharray: 3 4;
  }
  .dot {
    fill: color-mix(in srgb, var(--accent) 55%, var(--ink-faint));
    opacity: 0.75;
  }
  .avg {
    fill: none;
    stroke: var(--primary);
    stroke-width: 2.5;
    stroke-linejoin: round;
  }
  .tick {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
  }
  .axis,
  .empty {
    font-size: 12px;
    fill: var(--ink-soft);
  }
</style>
