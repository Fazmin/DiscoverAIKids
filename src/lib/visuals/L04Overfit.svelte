<!--
  Lab 4: underfitting and overfitting. Real least-squares curves of three wigglinesses, with
  their real average misses on the training dots and on new dots.
-->
<script lang="ts">
  import { TEST, TRAIN, fit, miss } from './parts/overfit';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const uid = $props.id();
  const KINDS = [
    { name: 'Too simple', degree: 1, say: 'A straight line misses the pattern: it underfits.' },
    { name: 'About right', degree: 3, say: 'It follows the pattern, not every wobble.' },
    { name: 'Too wiggly', degree: 9, say: 'It hits every training dot, but it memorised the noise: it overfits.' },
  ].map((k) => {
    const f = fit(TRAIN, k.degree);
    return { ...k, f, train: miss(f, TRAIN), test: miss(f, TEST) };
  });
  const X = (x: number) => 20 + x * 340;
  const Y = (y: number) => 168 - y * 140;
  let pick = $state(0);
  let showNew = $state(false);
  const k = $derived(KINDS[pick]);
  const curve = $derived('M' + Array.from({ length: 171 }, (_, i) => `${X(i / 170).toFixed(1)} ${Math.max(-400, Math.min(600, Y(k.f(i / 170)))).toFixed(1)}`).join('L'));
  const pct = (v: number) => (v * 100).toFixed(1);
</script>

<Figure {tier} {color} note={k.say} label="Three models fitted to the same dots">
  <svg viewBox="0 0 380 188" role="img" aria-label="{k.name}. Average miss on training dots {pct(k.train)}, on new dots {pct(k.test)}.">
    <clipPath id="fit-{uid}"><rect x="12" y="6" width="356" height="176" /></clipPath>
    <path d="M12 6V182H368" class="axis" />
    <path d={curve} class="curve" clip-path="url(#fit-{uid})" />
    {#each TRAIN as [x, y]}<circle cx={X(x)} cy={Y(y)} r="6.5" class="train" />{/each}
    {#if showNew}{#each TEST as [x, y]}<rect x={X(x) - 6} y={Y(y) - 6} width="12" height="12" rx="2" class="test" />{/each}{/if}
  </svg>
  <dl>
    <div><dt><span class="key train"></span> Miss on training dots</dt><dd class="mono">{pct(k.train)}</dd></div>
    <div class={{ hidden: !showNew }}><dt><span class="key test"></span> Miss on new dots</dt><dd class="mono">{showNew ? pct(k.test) : '?'}</dd></div>
  </dl>
  {#snippet controls()}
    {#each KINDS as kind, i}<button type="button" aria-pressed={pick === i} onclick={() => (pick = i)}>{kind.name}</button>{/each}
    <button class="main" type="button" onclick={() => (showNew = !showNew)}>{showNew ? 'Hide new dots' : 'Test on new dots'}</button>
  {/snippet}
</Figure>

<style>
  .curve {
    fill: none;
    stroke: var(--c);
    stroke-width: 4;
  }
  .train {
    fill: var(--ink);
  }
  .test {
    fill: #ffd02e;
    stroke: #1b1838;
    stroke-width: 2;
  }
  dl {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin: 8px 0 0;
    font-size: 13.5px;
  }
  dl div {
    padding: 6px 10px;
    border-radius: 5px;
    background: var(--surface-2);
  }
  dt {
    color: var(--ink-soft);
  }
  dd {
    margin: 0;
    font-size: 19px;
    font-weight: 700;
  }
  .key {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--ink);
  }
  .key.test {
    border: 1.5px solid #1b1838;
    border-radius: 2px;
    background: #ffd02e;
  }
</style>
