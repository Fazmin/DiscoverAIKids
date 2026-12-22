<!-- A short burst of inked confetti: paper strips, dots and stars. Skipped entirely when reduced motion is on. -->
<script lang="ts">
  let { count = 46, spread = 1 }: { count?: number; spread?: number } = $props();
  const colors = ['#5b5bd6', '#ff7a3d', '#2ecc7a', '#ffd02e', '#35b9f2', '#ff4b7b', '#a56bff'];
  // A burst is drawn once when it appears.
  // svelte-ignore state_referenced_locally
  const pieces = Array.from({ length: count }, (_, i) => ({
    left: 50 + (Math.random() - 0.5) * 80 * spread,
    delay: Math.random() * 180,
    x: (Math.random() - 0.5) * 520 * spread,
    y: -160 - Math.random() * 260,
    r: (Math.random() - 0.5) * 720,
    color: colors[i % colors.length],
    kind: i % 4 === 0 ? 'star' : Math.random() > 0.55 ? 'round' : 'strip',
    size: 11 + Math.random() * 9,
  }));
</script>

<div class="confetti" aria-hidden="true">
  {#each pieces as p}
    <span
      class={p.kind}
      style="left: {p.left}%; width: {p.kind === 'star' ? p.size * 1.7 : p.size}px; height: {p.kind === 'star' ? p.size * 1.7 : p.kind === 'round' ? p.size : p.size * 0.6}px; --tint: {p.color}; animation-delay: {p.delay}ms; --x: {p.x}px; --y: {p.y}px; --r: {p.r}deg"
    >{#if p.kind === 'star'}<svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7 .8-5.2 4.9 1.4 7.1L12 17.9 5.8 21.4l1.4-7.1L2 9.4l7-.8z" /></svg>{/if}</span>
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
    border: 2px solid #1b1838;
    border-radius: 3px;
    background: var(--tint);
    opacity: 0;
    animation: burst 1.5s cubic-bezier(0.2, 0.7, 0.3, 1) forwards;
  }
  .round {
    border-radius: 50%;
  }
  .star {
    border: none;
    background: none;
  }
  .star path {
    fill: var(--tint);
    stroke: #1b1838;
    stroke-width: 2.2;
    stroke-linejoin: round;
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
