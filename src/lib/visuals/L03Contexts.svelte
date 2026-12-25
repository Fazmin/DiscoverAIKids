<!--
  Lab 3: why similar words get similar numbers. Each word's row counts the sentences it turns
  up in; two rows are compared with the cosine of the angle between them.
-->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const COLS = ['the … barked', 'fed the …', 'played the …'];
  const ROWS = [
    { w: 'dog', e: '🐕', n: [6, 5, 0] },
    { w: 'puppy', e: '🐶', n: [4, 5, 1] },
    { w: 'piano', e: '🎹', n: [0, 0, 7] },
    { w: 'trumpet', e: '🎺', n: [0, 1, 6] },
  ];
  let picked = $state([0, 1]);
  const pick = (i: number) => {
    if (!picked.includes(i)) picked = [picked[1], i];
  };
  const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
  const sim = $derived.by(() => {
    const [a, b] = picked.map((i) => ROWS[i].n);
    return dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b));
  });
  const note = $derived(`${ROWS[picked[0]].w} and ${ROWS[picked[1]].w}: similarity ${sim.toFixed(2)}. ${sim > 0.8 ? 'Used in the same places, so they sit close together on the map.' : 'Used in different places, so they sit far apart.'}`);
</script>

<Figure {tier} {color} {note} label="Counting which sentences each word appears in">
  <table>
    <thead><tr><th scope="col">pretend counts</th>{#each COLS as c}<th scope="col">{c}</th>{/each}</tr></thead>
    <tbody>
      {#each ROWS as r, i}
        <tr class={{ on: picked.includes(i) }}>
          <th scope="row"><button type="button" aria-pressed={picked.includes(i)} onclick={() => pick(i)}><span class="emoji">{r.e}</span> {r.w}</button></th>
          {#each r.n as v}<td class="mono"><span style="--v: {v / 7}">{v}</span></td>{/each}
        </tr>
      {/each}
    </tbody>
  </table>
  {#snippet controls()}
    <span class="meter" aria-hidden="true"><span style="width: {sim * 100}%"></span></span>
  {/snippet}
</Figure>

<style>
  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 4px;
  }
  thead th {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-soft);
    line-height: 1.2;
  }
  tbody th button {
    width: 100%;
    padding: 4px 8px;
    min-height: 44px;
    text-align: left;
    white-space: nowrap;
  }
  td {
    padding: 0;
    text-align: center;
  }
  td span {
    display: grid;
    place-items: center;
    min-height: 44px;
    border-radius: 5px;
    background: color-mix(in srgb, var(--sky) calc(var(--v) * 62%), var(--surface-2));
    color: var(--ink);
    font-weight: 700;
  }
  .meter {
    width: 100%;
    height: 12px;
    border-radius: 6px;
    background: var(--surface);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    background: var(--c);
    transition: width var(--dur) var(--ease-out);
  }
</style>
