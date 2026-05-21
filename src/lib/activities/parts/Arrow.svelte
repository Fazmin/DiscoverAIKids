<!-- A chunky arrow for command blocks, pointing up, right, down or left. Decorative: the button around it carries the label. -->
<script lang="ts">
  import type { Dir } from '$lib/sims/grid';

  let { dir, size = 34 }: { dir: Dir; size?: number } = $props();
  const angle = $derived({ up: 0, right: 90, down: 180, left: 270 }[dir]);
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style="transform: rotate({angle}deg)">
  <path d="M12 3 L20.5 12 H15 V21 H9 V12 H3.5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
</svg>

<style>
  svg {
    display: block;
    flex: none;
  }
</style>
