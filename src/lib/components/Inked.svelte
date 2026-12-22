<!--
  Draws a group of SVG shapes as one inked cartoon object: the shapes are drawn twice, first
  underneath with an ink line round every one of them, then normally on top. Only the line
  round the outside of the group stays visible, however many shapes it is made of.

  A shape that has a stroke of its own needs its width again as `style="--w: 5px"`, so the ink
  can reach past it. Give `class="fine"` to whiskers, ground shadows and other marks that
  should not be inked.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { line = 1.7, children }: { line?: number; children: Snippet } = $props();
</script>

<g class="under" style="--line: {line * 2}px" aria-hidden="true">{@render children()}</g>
<g>{@render children()}</g>

<style>
  .under :global(:is(path, rect, circle, ellipse, polygon)) {
    stroke: #1b1838;
    stroke-width: calc(var(--w, 0px) + var(--line));
    stroke-linejoin: round;
  }
  .under :global(:is(.fine, text)) {
    display: none;
  }
</style>
