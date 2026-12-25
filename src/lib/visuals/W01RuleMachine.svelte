<!-- World 1: a toaster follows one rule. However often you press it, the same thing happens. -->
<script lang="ts">
  import { sfx } from '$lib/sound';
  import Figure from './parts/Figure.svelte';
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const MOST = 5;
  let presses = $state(0);
  const note = $derived(presses === 0 ? 'Push the lever a few times!' : presses < 3 ? 'Bread in, toast out.' : 'The same every time! It only follows its rule.');

  function press() {
    presses = presses >= MOST ? 1 : presses + 1;
    sfx.pop();
  }
</script>

<Figure {tier} {color} {note} label="A toaster that always does the same thing">
  <svg viewBox="0 0 400 250" role="img" aria-label="{presses} slices of toast made, all the same">
    {#key presses}
      <g class={['slice', { pop: presses > 0 }]}>
        <path d="M150 96V52Q136 34 160 26H240Q264 34 250 52V96Z" class={['bread', { toast: presses > 0 }]} />
      </g>
    {/key}
    <rect x="112" y="78" width="176" height="104" rx="26" class="body" />
    <path d="M140 82H260" class="slot" />
    <path d="M128 160H272" class="shine" />
    <path d="M298 106V152" class="slot thin" />
    {#key presses}<rect x="286" y="104" width="34" height="16" rx="7" class={['lever', { push: presses > 0 }]} />{/key}
    <text x="200" y="140" class="rule mid">bread → toast</text>
    {#each { length: MOST }, i}
      <g transform="translate({74 + i * 56} 204)" class={['made', { on: i < presses }]}>
        <path d="M0 36V13Q-6 4 6 0H34Q46 4 40 13V36Z" class="bread toast" />
      </g>
    {/each}
  </svg>
  {#snippet controls()}<button class="main" type="button" onclick={press}>{presses >= MOST ? 'Start again' : 'Push the lever'}</button>{/snippet}
</Figure>

<style>
  .bread {
    fill: #ffe3b0;
    stroke: #1b1838;
    stroke-width: 3.5;
  }
  .bread.toast {
    fill: #d98b3a;
  }
  .body {
    fill: var(--c);
    stroke: #1b1838;
    stroke-width: 4;
  }
  .shine {
    stroke: rgb(255 255 255 / 0.45);
    stroke-width: 6;
  }
  .slot {
    stroke: #1b1838;
    stroke-width: 9;
  }
  .slot.thin {
    stroke: var(--edge-quiet);
    stroke-width: 5;
  }
  .lever {
    fill: #ffd02e;
    stroke: #1b1838;
    stroke-width: 3;
  }
  .rule {
    fill: #fff;
    paint-order: stroke;
    stroke: #1b1838;
    stroke-width: 5;
    font: 600 21px var(--font-heading);
  }
  .made {
    opacity: 0.16;
    transition: opacity var(--dur);
  }
  .made.on {
    opacity: 1;
  }
  .pop {
    animation: jump 620ms var(--ease-spring) both;
  }
  .push {
    animation: push 420ms var(--ease-out) both;
  }
  @keyframes jump {
    from {
      transform: translateY(56px);
    }
  }
  @keyframes push {
    40% {
      transform: translateY(34px);
    }
  }
</style>
