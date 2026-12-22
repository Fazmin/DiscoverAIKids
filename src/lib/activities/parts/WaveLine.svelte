<!-- A drawing of a sound wave (World 4). `drawKey` changes to draw it again from the left. -->
<script lang="ts">
  import { wavePath, wavePicture, DURATION, type SoundKind } from '$lib/sims/waves';

  let {
    kind,
    width = 300,
    height = 110,
    drawKey = 0,
    label = 'A sound wave',
  }: { kind: SoundKind; width?: number; height?: number; drawKey?: number; label?: string } = $props();

  const d = $derived(wavePath(wavePicture(kind, 200), width, height));
  const dur = $derived(Math.max(0.5, DURATION[kind] * 1.4));
</script>

<svg class="wave" viewBox="0 0 {width} {height}" {width} {height} role="img" aria-label={label}>
  <line x1="0" y1={height / 2} x2={width} y2={height / 2} class="mid" />
  {#key drawKey}
    <path {d} pathLength="1" class="line" style="animation-duration: {dur}s" />
  {/key}
</svg>

<style>
  .wave {
    display: block;
    max-width: 100%;
    height: auto;
    overflow: visible;
  }
  .mid {
    stroke: var(--line);
    stroke-width: 2;
    stroke-dasharray: 6 6;
  }
  .line {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    stroke-linejoin: round;
    stroke-linecap: round;
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: draw linear forwards;
  }
  @keyframes draw {
    to {
      stroke-dashoffset: 0;
    }
  }
</style>
