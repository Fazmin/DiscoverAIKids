<!-- Lab 4, supervised learning: labelled dots in, a dividing line learned, new dots labelled. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  // Pretend animals: x = weight (kg), y = ear pointiness (0–10).
  const TRAIN = [
    [3, 8.6, 'cat'], [4.2, 7.4, 'cat'], [5, 9, 'cat'], [3.8, 6.2, 'cat'], [6.2, 7.8, 'cat'], [5.6, 6.4, 'cat'],
    [12, 3.4, 'dog'], [15, 5, 'dog'], [17, 2.2, 'dog'], [13.6, 1.6, 'dog'], [18, 4.2, 'dog'], [10.8, 2.6, 'dog'],
  ] as [number, number, string][];
  const NEW = [[7, 5.6], [14.6, 6.4], [4.6, 4.8], [16, 3.2]];
  const X = (kg: number) => 34 + kg * 16.6;
  const Y = (p: number) => 196 - p * 18;

  // The simplest honest learner: compare a new animal with the average cat and average dog.
  const middle = (k: string) => {
    const g = TRAIN.filter((t) => t[2] === k);
    return [g.reduce((s, t) => s + X(t[0]), 0) / g.length, g.reduce((s, t) => s + Y(t[1]), 0) / g.length];
  };
  const [C, D] = [middle('cat'), middle('dog')];
  const label = (x: number, y: number) => (Math.hypot(x - C[0], y - C[1]) < Math.hypot(x - D[0], y - D[1]) ? 'cat' : 'dog');
  /** The line halfway between the two averages: x on it at height y. */
  const edge = (y: number) => (C[0] + D[0]) / 2 - ((y - (C[1] + D[1]) / 2) * (D[1] - C[1])) / (D[0] - C[0]);

  let trained = $state(false);
  let added = $state(0);
  const note = $derived(
    !trained
      ? 'Every training example has a label. Train the model on them.'
      : added === 0
        ? 'It learned a dividing line. Now give it an animal with no label.'
        : `No label given. The model predicts: ${label(X(NEW[added - 1][0]), Y(NEW[added - 1][1]))}.`,
  );
</script>

<Figure {tier} {color} {note} label="Learning from labelled examples">
  <svg viewBox="0 0 380 224" role="img" aria-label={note}>
    {#if trained}
      <path d="M34 12H{edge(12)}L{edge(196)} 196H34Z" class="zone cat" />
      <path d="M{edge(12)} 12H372V196H{edge(196)}Z" class="zone dog" />
      <line x1={edge(12)} y1="12" x2={edge(196)} y2="196" class="line" />
    {/if}
    <path d="M34 12V196H372" class="axis" />
    {#each TRAIN as [kg, p, k]}<text x={X(kg)} y={Y(p) + 7} class="mid pet">{k === 'cat' ? '🐱' : '🐶'}</text>{/each}
    {#each NEW.slice(0, added) as [kg, p], i}
      {const k = $derived(label(X(kg), Y(p)))}
      <circle cx={X(kg)} cy={Y(p)} r="16" class={['new', { last: i === added - 1 }]} />
      <text x={X(kg)} y={Y(p) + 5} class="mid strong t dark">{k}</text>
    {/each}
    <text x="372" y="216" class="t soft end">heavier →</text>
    <text x="24" y="196" class="t soft" transform="rotate(-90 24 196)">pointier ears →</text>
  </svg>
  {#snippet controls()}
    {#if !trained}<button class="main" type="button" onclick={() => (trained = true)}>Train on 12 examples</button>
    {:else}
      <button class="main" type="button" onclick={() => (added = added >= NEW.length ? 1 : added + 1)}>Give it a new animal</button>
      <button type="button" onclick={() => ((trained = false), (added = 0))}>Start again</button>
    {/if}
  {/snippet}
</Figure>

<style>
  .pet {
    font-size: 21px;
    font-family: var(--font-emoji);
  }
  .zone.cat {
    fill: color-mix(in srgb, var(--coral) 16%, transparent);
  }
  .zone.dog {
    fill: color-mix(in srgb, var(--sky) 18%, transparent);
  }
  .line {
    stroke: var(--ink);
    stroke-width: 2.5;
    stroke-dasharray: 7 6;
  }
  .new {
    fill: #ffd02e;
    stroke: #1b1838;
    stroke-width: 1.5;
  }
  .new.last {
    stroke-width: 3.5;
  }
  text.t.dark {
    fill: #1b1838;
    font-size: 13px;
  }
</style>
