<!--
  Big pictures for a comic panel. Content gives one to three pictures as emoji; they are
  drawn by our comic font (docs/ART.md) and set as overlapping cut-out stickers, each a
  little crooked, popping in one after another.
-->
<script lang="ts">
  let { picture, delay = 0 }: { picture: string; delay?: number } = $props();

  const parts = $derived([...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(picture)].map((s) => s.segment).filter((s) => s.trim()));
  // Tilt and height of each sticker, for one, two or three of them.
  const POSES = [[[-4, 0]], [[-7, -4], [6, 5]], [[-9, 6], [0, -8], [8, 6]]];
  const poses = $derived(POSES[Math.min(parts.length, 3) - 1] ?? POSES[2]);
</script>

<span class="art n{Math.min(parts.length, 3)}" aria-hidden="true">
  {#each parts as p, i (i)}
    <span class="cut emoji sticker" style="--tilt: {poses[i % poses.length][0]}deg; --lift: {poses[i % poses.length][1]}%; animation-delay: {delay + i * 160}ms">{p}</span>
  {/each}
</span>

<style>
  .art {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    container-type: inline-size;
    line-height: 1;
  }
  .cut {
    flex: none;
    /* Room for the outline and the shadow, which the filter would otherwise cut off. */
    padding: 0.16em 0.08em;
    margin: -0.16em -0.08em;
    font-size: min(62cqi, var(--art-max, 230px));
    transform: translateY(var(--lift)) rotate(var(--tilt));
    animation: slap 0.5s var(--ease-spring) both;
  }
  .n2 .cut {
    font-size: min(43cqi, var(--art-max, 195px));
  }
  .n2 .cut + .cut {
    margin-left: -0.22em;
  }
  .n3 .cut {
    font-size: min(33cqi, var(--art-max, 160px));
  }
  .n3 .cut + .cut {
    margin-left: -0.26em;
  }
  .n3 .cut:nth-child(2) {
    z-index: 1;
    font-size: min(38cqi, var(--art-max, 180px));
  }
  /* Slapped onto the page like a sticker. */
  @keyframes slap {
    from {
      opacity: 0;
      transform: translateY(var(--lift)) rotate(calc(var(--tilt) * -3)) scale(1.5);
    }
  }
</style>
