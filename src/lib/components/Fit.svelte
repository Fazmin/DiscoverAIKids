<!--
  Shrinks a board that has a fixed width (a maze, a pixel grid, a diagram) to fit a narrow
  screen. Where there's room it changes nothing. Pointer positions must be measured against
  the drawn size (getBoundingClientRect), as every activity already does.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    children,
    /** The smallest it may be drawn; below this it scrolls sideways instead. */
    min = 0
  }: { children: Snippet; min?: number } = $props();

  let room = $state(0);
  let width = $state(0);
  let height = $state(0);
  // A pixel of slack: measured sizes are rounded.
  const scale = $derived(room && width > room + 1 ? Math.max(min, room / width) : 1);
  const scrolls = $derived(room > 0 && width * scale > room + 1);
</script>

<div class={['room', { scrolls }]} bind:clientWidth={room} style:height={scale < 1 ? `${Math.ceil(height * scale)}px` : null}>
  <div class="board" bind:offsetWidth={width} bind:offsetHeight={height} style:transform={scale < 1 ? `scale(${scale})` : null}
    style:margin-right={scrolls ? `${Math.floor(width * (scale - 1))}px` : null}>
    {@render children()}
  </div>
</div>

<style>
  .room {
    min-width: 0;
    width: 100%;
  }
  /* Only the drawn width scrolls, not the unscaled one. */
  .scrolls {
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
  }
  .board {
    width: max-content;
    margin-inline: auto;
    transform-origin: 0 0;
  }
  /* On a phone the board never decides how wide its card is. */
  @media (max-width: 640px) {
    .room {
      contain: inline-size;
    }
  }
  /* Too wide for the room: start at the edge, so scaling brings it all back in. */
  .board[style*='scale'] {
    margin-inline: 0;
  }
</style>
