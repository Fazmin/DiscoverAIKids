<!-- A short burst of soft confetti. Skipped entirely when reduced motion is on. -->
<script lang="ts">
  let { count = 46, spread = 1 }: { count?: number; spread?: number } = $props();
  const colors = ['#5B5BD6', '#FF7A59', '#2BB673', '#FFC23D', '#3FB8E8', '#FF6B8B', '#9B6BFF'];
  // A burst is drawn once when it appears.
  // svelte-ignore state_referenced_locally
  const pieces = Array.from({ length: count }, (_, i) => ({
    left: 50 + (Math.random() - 0.5) * 80 * spread,
    delay: Math.random() * 180,
    x: (Math.random() - 0.5) * 520 * spread,
    y: -160 - Math.random() * 260,
    r: (Math.random() - 0.5) * 720,
    color: colors[i % colors.length],
    round: Math.random() > 0.55,
    size: 8 + Math.random() * 8,
  }));
</script>

<div class="confetti" aria-hidden="true">
  {#each pieces as p}
    <span class={{ round: p.round }}
      style="left: {p.left}%; width: {p.size}px; height: {p.round ? p.size : p.size * 0.5}px; background: {p.color}; animation-delay: {p.delay}ms; --x: {p.x}px; --y: {p.y}px; --r: {p.r}deg"
    ></span>
  {/each}
</div>

<style>
  .confetti {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: visible;
  }
  span {
    position: absolute;
    top: 55%;
    border-radius: 3px;
    opacity: 0;
    animation: burst 1.5s cubic-bezier(0.2, 0.7, 0.3, 1) forwards;
  }
  .round {
    border-radius: 50%;
  }
  @keyframes burst {
    0% { opacity: 1; transform: translate(0, 0) rotate(0); }
    60% { opacity: 1; transform: translate(var(--x), var(--y)) rotate(var(--r)); }
    100% { opacity: 0; transform: translate(calc(var(--x) * 1.1), calc(var(--y) * -0.4)) rotate(calc(var(--r) * 1.4)); }
  }
  :global([data-motion='reduced']) .confetti {
    display: none;
  }
</style>
