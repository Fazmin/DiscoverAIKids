<script lang="ts">
  import { onMount } from 'svelte';
  import { sfx } from '$lib/sound';
  import Icon from './Icon.svelte';
  let { value, size = 22, animate = false }: { value: number; size?: number; animate?: boolean } = $props();

  // Animated stars chime one by one, rising in pitch, in time with their pop-in.
  onMount(() => {
    if (!animate) return;
    const timers = Array.from({ length: value }, (_, i) => setTimeout(() => sfx.star(i), (i + 1) * 220 + 120));
    return () => timers.forEach(clearTimeout);
  });
</script>

<span class="stars" role="img" aria-label="{value} of 3 stars">
  {#each [1, 2, 3] as n}
    <span class={['star', { on: n <= value, animate }]} style="animation-delay: {n * 220}ms">
      <Icon name="star" {size} />
    </span>
  {/each}
</span>

<style>
  .stars {
    display: inline-flex;
    gap: 2px;
  }
  .star {
    color: var(--line);
    display: inline-flex;
  }
  .star.on {
    color: var(--sun);
    /* An ink edge, so gold stars read on any paper. */
    filter: drop-shadow(1.2px 0 0 #1b1838) drop-shadow(-1.2px 0 0 #1b1838) drop-shadow(0 1.2px 0 #1b1838) drop-shadow(0 -1.2px 0 #1b1838);
  }
  .star.on.animate {
    animation: star-in 0.6s var(--ease-spring) both;
  }
  @keyframes star-in {
    from { transform: scale(0) rotate(-40deg); opacity: 0; }
    to { transform: none; opacity: 1; }
  }
</style>
