<!-- Lab 8: temperature reshaping real probabilities: p^(1/T), then scaled to add up to 100%. -->
<script lang="ts">
  import { seeded } from '$lib/activities/types';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const NEXT = [['bright', 0.48], ['full', 0.27], ['round', 0.15], ['hungry', 0.07], ['cheese', 0.03]] as [string, number][];
  const rnd = seeded(31);
  let T = $state(1);
  let picks = $state<string[]>([]);
  const probs = $derived.by(() => {
    const raw = NEXT.map(([, p]) => p ** (1 / T));
    const sum = raw.reduce((a, b) => a + b, 0);
    return raw.map((r) => r / sum);
  });
  const note = $derived(picks.length ? `Picked: ${picks.join(', ')}` : T < 0.6 ? 'Low: the top word wins almost every time.' : T > 1.4 ? 'High: even “cheese” gets a real chance.' : 'At 1.0 the model’s own probabilities are used as they are.');

  function pick() {
    const out: string[] = [];
    for (let i = 0; i < 6; i++) {
      let r = rnd();
      out.push(NEXT[probs.findIndex((p) => (r -= p) < 0)]?.[0] ?? NEXT[0][0]);
    }
    picks = out;
  }
</script>

<Figure {tier} {color} {note} label="How temperature changes the next-token bars">
  <p class="prompt">The moon is <b>___</b></p>
  <div class="bars">
    {#each NEXT as [w], i}
      <span>{w}</span>
      <span class="track"><span style="width: {probs[i] * 100}%"></span></span>
      <span class="mono">{probs[i] < 0.01 ? '<1' : Math.round(probs[i] * 100)}%</span>
    {/each}
  </div>
  {#snippet controls()}
    <label><span>Temperature <b class="num">{T.toFixed(1)}</b></span><input type="range" min="0.2" max="2" step="0.1" value={T} aria-label="Temperature" oninput={(e) => ((T = Number(e.currentTarget.value)), (picks = []))} /></label>
    <button class="main" type="button" onclick={pick}>Pick 6 times</button>
  {/snippet}
</Figure>

<style>
  .prompt {
    margin: 0 0 10px;
    font-size: 19px;
  }
  .bars {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) 3em;
    align-items: center;
    gap: 7px 10px;
    font-size: 16px;
  }
  .track {
    height: 20px;
    border-radius: 4px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    border-radius: 4px;
    background: var(--c);
    transition: width var(--dur) var(--ease-out);
  }
  .mono {
    text-align: right;
  }
</style>
