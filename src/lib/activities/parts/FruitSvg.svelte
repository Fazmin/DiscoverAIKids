<!-- An apple or banana drawn from its features, so what Bit "sees" matches what kids see. -->
<script lang="ts">
  import Inked from '$lib/components/Inked.svelte';
  import { fruitColor, type Fruit } from '$lib/sims/fruit';
  let { fruit, size = 120, mystery = false }: { fruit: Fruit; size?: number; mystery?: boolean } = $props();
  const fill = $derived(fruitColor(fruit));
  const uid = $props.id();
</script>

<svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={mystery ? 'Mystery fruit' : `${fruit.color} ${fruit.kind}`}>
  <ellipse cx="50" cy="92" rx="28" ry="4" fill="rgb(27 24 56 / 0.18)" />
  <g transform="rotate({fruit.tilt} 50 55) translate(50 55) scale({fruit.size}) translate(-50 -55)">
    {#if fruit.kind === 'apple'}
      <Inked line={2.4}>
        <path d="M50 33 Q51 22 57 14" stroke="#7a4a1e" stroke-width="4" style="--w: 4px" fill="none" stroke-linecap="round" />
        <path d="M55 22 Q68 12 76 20 Q66 30 55 22 Z" fill="#2ecc7a" />
        <path d="M50 32 C30 18 10 30 14 56 C18 82 38 94 50 87 C62 94 82 82 86 56 C90 30 70 18 50 32 Z" fill={fill} />
      </Inked>
      <clipPath id="body-{uid}"><path d="M50 32 C30 18 10 30 14 56 C18 82 38 94 50 87 C62 94 82 82 86 56 C90 30 70 18 50 32 Z" /></clipPath>
      <path class="shade" clip-path="url(#body-{uid})" fill-rule="evenodd" d="M0 0H100V100H0Z M43 25 C23 11 3 23 7 49 C11 75 31 87 43 80 C55 87 75 75 79 49 C83 23 63 11 43 25 Z" />
      <path class="gloss" d="M24 47 Q26 38 34 36" />
    {:else}
      <Inked line={2.4}>
        <path d="M16 31 L19 24" stroke="#5b3a1a" stroke-width="5" style="--w: 5px" stroke-linecap="round" />
        <path d="M14 34 C22 76 70 92 90 62 C92 58 88 56 85 59 C66 78 34 70 24 32 C23 27 13 28 14 34 Z" fill={fill} />
        <circle cx="88" cy="61" r="2.6" fill="#5b3a1a" />
      </Inked>
      <clipPath id="body-{uid}"><path d="M14 34 C22 76 70 92 90 62 C92 58 88 56 85 59 C66 78 34 70 24 32 C23 27 13 28 14 34 Z" /></clipPath>
      <path class="shade" clip-path="url(#body-{uid})" d="M10 40 C24 74 66 86 92 56 L92 90 L10 90 Z" />
      <path class="gloss" d="M22 42 Q27 54 36 60" />
    {/if}
  </g>
  {#if mystery}
    <circle cx="80" cy="20" r="14" fill="var(--primary)" stroke="#1b1838" stroke-width="2" />
    <text x="80" y="26" text-anchor="middle" font-size="18" font-weight="700" fill="var(--primary-ink)" font-family="Fredoka, sans-serif">?</text>
  {/if}
</svg>

<style>
  .shade {
    fill: rgb(27 24 56 / 0.2);
  }
  .gloss {
    fill: none;
    stroke: rgb(255 255 255 / 0.8);
    stroke-width: 4.5;
    stroke-linecap: round;
  }
</style>
