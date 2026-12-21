<!-- An apple or banana drawn from its features, so what Bit "sees" matches what kids see. -->
<script lang="ts">
  import { fruitColor, type Fruit } from '$lib/sims/fruit';
  let { fruit, size = 120, mystery = false }: { fruit: Fruit; size?: number; mystery?: boolean } = $props();
  const fill = $derived(fruitColor(fruit));
  const uid = $props.id();
</script>

<svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={mystery ? 'Mystery fruit' : `${fruit.color} ${fruit.kind}`}>
  <defs>
    <radialGradient id="shine-{uid}" cx="0.35" cy="0.35" r="0.7">
      <stop offset="0" stop-color="white" stop-opacity="0.55" />
      <stop offset="0.5" stop-color="white" stop-opacity="0" />
    </radialGradient>
  </defs>
  <ellipse cx="50" cy="92" rx="28" ry="4" fill="rgb(30 34 69 / 0.12)" />
  <g transform="rotate({fruit.tilt} 50 55) translate(50 55) scale({fruit.size}) translate(-50 -55)">
    {#if fruit.kind === 'apple'}
      <path d="M50 32 C30 18 10 30 14 56 C18 82 38 94 50 87 C62 94 82 82 86 56 C90 30 70 18 50 32 Z" fill={fill} />
      <path d="M50 32 C30 18 10 30 14 56 C18 82 38 94 50 87 C62 94 82 82 86 56 C90 30 70 18 50 32 Z" fill="url(#shine-{uid})" />
      <path d="M50 33 Q51 22 57 14" stroke="#7a4a1e" stroke-width="4" fill="none" stroke-linecap="round" />
      <path d="M55 22 Q68 12 76 20 Q66 30 55 22 Z" fill="#4caf50" />
    {:else}
      <path d="M14 34 C22 76 70 92 90 62 C92 58 88 56 85 59 C66 78 34 70 24 32 C23 27 13 28 14 34 Z" fill={fill} />
      <path d="M14 34 C22 76 70 92 90 62 C92 58 88 56 85 59 C66 78 34 70 24 32 C23 27 13 28 14 34 Z" fill="url(#shine-{uid})" />
      <path d="M16 31 L19 24" stroke="#5b3a1a" stroke-width="5" stroke-linecap="round" />
      <circle cx="88" cy="61" r="2.6" fill="#5b3a1a" />
    {/if}
  </g>
  {#if mystery}
    <circle cx="80" cy="20" r="14" fill="var(--primary)" />
    <text x="80" y="26" text-anchor="middle" font-size="18" font-weight="700" fill="var(--primary-ink)" font-family="Fredoka, sans-serif">?</text>
  {/if}
</svg>
