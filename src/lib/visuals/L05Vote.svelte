<!-- Lab 5: one artificial neuron deciding whether to go to the park, with all its arithmetic. -->
<script lang="ts">
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const INPUTS = [
    { name: 'Sunny', e: '🌞', w: 2 },
    { name: 'Friend’s coming', e: '👋', w: 3 },
    { name: 'Homework due', e: '📚', w: -4 },
  ];
  const BIAS = -1;
  let on = $state([true, false, false]);
  const sum = $derived(INPUTS.reduce((s, x, i) => s + (on[i] ? x.w : 0), BIAS));
  const sign = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
  const note = $derived(`${INPUTS.map((x, i) => `${on[i] ? 1 : 0} × ${x.w < 0 ? `−${-x.w}` : x.w}`).join(' + ')} − 1 = ${sum < 0 ? `−${-sum}` : sum}. ${sum > 0 ? 'Above 0: it fires. Go to the park!' : 'Not above 0: it stays quiet.'}`);
</script>

<Figure {tier} {color} {note} label="A neuron weighing up three inputs">
  <div class="neuron">
    <div class="ins">
      {#each INPUTS as x, i}
        <button type="button" aria-pressed={on[i]} onclick={() => (on[i] = !on[i])}><span class="emoji">{x.e}</span> {x.name}<b class="mono">{on[i] ? 1 : 0}</b></button>
      {/each}
    </div>
    <svg viewBox="0 0 200 180" role="img" aria-label="Total {sum}. The neuron {sum > 0 ? 'fires' : 'stays quiet'}.">
      {#each INPUTS as x, i}
        <line x1="0" y1={30 + i * 60} x2="112" y2="90" class={['wire', { neg: x.w < 0, off: !on[i] }]} stroke-width={Math.abs(x.w) * 2.4} />
        <text x="30" y={[30, 82, 156][i]} class="t strong mono wt">{sign(x.w)}</text>
      {/each}
      <circle cx="136" cy="90" r="42" class={['cell', { fires: sum > 0 }]} />
      <text x="136" y="99" class="mid mono total">{sum < 0 ? `−${-sum}` : sum}</text>
      <text x="136" y="152" class="t soft mid">bias −1</text>
      <text x="136" y="36" class="t strong mid">{sum > 0 ? 'FIRES' : 'quiet'}</text>
    </svg>
  </div>
</Figure>

<style>
  .neuron {
    display: grid;
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
    align-items: center;
  }
  .ins {
    display: grid;
    gap: 12px;
  }
  .ins button {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 46px;
    padding: 4px 9px;
    font-size: 14px;
    text-align: left;
  }
  .ins .emoji {
    font-size: 22px;
  }
  .ins b {
    margin-left: auto;
  }
  .wire {
    stroke: var(--mint);
    transition: opacity var(--dur);
  }
  .wire.neg {
    stroke: var(--rose);
  }
  .wire.off {
    opacity: 0.25;
  }
  .wt {
    paint-order: stroke;
    stroke: var(--surface);
    stroke-width: 5;
  }
  .cell {
    fill: var(--surface-2);
    stroke: var(--edge);
    stroke-width: 2;
    transition: fill var(--dur);
  }
  .cell.fires {
    fill: #ffd02e;
  }
  .cell.fires + .total {
    fill: #1b1838;
  }
  .total {
    fill: var(--ink);
    font-size: 28px;
    font-weight: 700;
  }
</style>
