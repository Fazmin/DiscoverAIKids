<!-- Lab 4, unsupervised learning: k-means really runs, one round at a time, on unlabelled dots. -->
<script lang="ts">
  import { seeded } from '$lib/activities/types';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  type P = [number, number];
  const rnd = seeded(12);
  const DOTS: P[] = ([[92, 62], [288, 74], [196, 162]] as P[]).flatMap(([x, y]) =>
    Array.from({ length: 11 }, () => [x + (rnd() + rnd() - 1) * 66, y + (rnd() + rnd() - 1) * 48] as P),
  );
  const FIRST: P[] = [[150, 40], [205, 60], [250, 120]];
  const nearest = (d: P, cs: P[]) => cs.reduce((best, c, i) => (Math.hypot(d[0] - c[0], d[1] - c[1]) < Math.hypot(d[0] - cs[best][0], d[1] - cs[best][1]) ? i : best), 0);

  let centres = $state<P[]>(FIRST);
  let groups = $state<number[]>([]);
  let round = $state(0);
  let settled = $state(false);

  function step() {
    if (settled) return void ((centres = FIRST), (groups = []), (round = 0), (settled = false));
    const next = DOTS.map((d) => nearest(d, centres));
    settled = round > 0 && next.every((g, i) => g === groups[i]);
    groups = next;
    centres = centres.map((c, k) => {
      const mine = DOTS.filter((_, i) => next[i] === k);
      return mine.length ? [mine.reduce((s, d) => s + d[0], 0) / mine.length, mine.reduce((s, d) => s + d[1], 0) / mine.length] : c;
    });
    round++;
  }
  const note = $derived(
    round === 0
      ? '33 dots, no labels. Can the computer find the groups?'
      : settled
        ? 'Settled: 3 groups. It found the structure, but a person has to say what each group means.'
        : `Round ${round}: each dot joins its nearest marker, then each marker moves to the middle of its dots.`,
  );
</script>

<Figure {tier} {color} {note} label="Finding groups in dots with no labels">
  <svg viewBox="0 0 380 222" role="img" aria-label={note}>
    {#each DOTS as d, i}<circle cx={d[0]} cy={d[1]} r="7" class="dot g{groups[i] ?? 'x'}" />{/each}
    {#each centres as c, k}
      {#if round}<g style="transform: translate({c[0]}px, {c[1]}px)" class="centre"><path d="M-9 -9L9 9M9 -9L-9 9" class="under" /><path d="M-9 -9L9 9M9 -9L-9 9" class="x g{k}" /></g>{/if}
    {/each}
  </svg>
  {#snippet controls()}<button class="main" type="button" onclick={step}>{settled ? 'Start again' : round ? 'Next round' : 'Find groups'}</button>{/snippet}
</Figure>

<style>
  .dot {
    fill: var(--ink-faint);
    transition: fill var(--dur);
  }
  .dot.g0 {
    fill: var(--coral);
  }
  .dot.g1 {
    fill: var(--sky);
  }
  .dot.g2 {
    fill: var(--mint);
  }
  .centre {
    transition: transform var(--dur-slow) var(--ease-out);
  }
  .x,
  .under {
    stroke: #ffd02e;
    stroke-width: 5;
  }
  .under {
    stroke: #1b1838;
    stroke-width: 10;
  }
</style>
