<!--
  A small robot that looks fancier at each level (1–6): antenna, arms, a chest light,
  ears, then a star. Used by UpgradeLoop (each new robot is a little better) and
  DreamHelper. `ghost` draws a dashed outline for a robot not built yet.
-->
<script lang="ts">
  import Inked from '$lib/components/Inked.svelte';
  let { level = 1, color = '#EAB308', size = 76, ghost = false, label = '' }: { level?: number; color?: string; size?: number; ghost?: boolean; label?: string } =
    $props();
</script>

<svg
  class={['mini-robot', { ghost }]}
  viewBox="0 0 100 110"
  width={size}
  height={size * 1.1}
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : 'true'}
  style="--bot: {color}"
>
  {#if ghost}
    <rect class="outline" x="26" y="20" width="48" height="36" rx="12" />
    <rect class="outline" x="22" y="60" width="56" height="40" rx="14" />
    <text class="q" x="50" y="88" text-anchor="middle">?</text>
  {:else}
    {#if level >= 6}<circle class="glow" cx="50" cy="58" r="48" />{/if}
    <Inked line={2.2}>
      {#if level >= 2}
        <path class="deep-stroke" d="M50 20V8" stroke-width="4" style="--w: 4px" stroke-linecap="round" />
        <circle class="light" cx="50" cy="7" r="5" />
      {/if}
      {#if level >= 3}
        <rect class="deep" x="8" y="64" width="12" height="28" rx="6" />
        <rect class="deep" x="80" y="64" width="12" height="28" rx="6" />
      {/if}
      {#if level >= 5}
        <rect class="deep" x="18" y="28" width="9" height="18" rx="4" />
        <rect class="deep" x="73" y="28" width="9" height="18" rx="4" />
      {/if}
      <rect class="body" x="22" y="60" width="56" height="40" rx="14" />
    </Inked>
    <Inked line={2.2}><rect class="body" x="26" y="20" width="48" height="36" rx="12" /></Inked>
    <rect class="face" x="32" y="27" width="36" height="22" rx="9" />
    <circle class="eye" cx="42" cy="37" r="4" />
    <circle class="eye" cx="58" cy="37" r="4" />
    <path class="smile" d="M44 44 q6 4 12 0" />
    <path class="gloss" d="M31 33 Q32 26 39 25" />
    {#if level >= 4}<circle class="light inked" cx="50" cy="78" r="7" />{/if}
    {#if level >= 6}<path class="star" d="M50 -2 l2.6 5.6 6 .6 -4.6 4 1.4 6 -5.4 -3.2 -5.4 3.2 1.4 -6 -4.6 -4 6 -.6z" transform="translate(0 2)" />{/if}
  {/if}
</svg>

<style>
  .mini-robot {
    overflow: visible;
  }
  .body {
    fill: var(--bot);
  }
  .deep {
    fill: color-mix(in srgb, var(--bot) 65%, #1b1838);
  }
  .deep-stroke {
    stroke: color-mix(in srgb, var(--bot) 65%, #1b1838);
  }
  .face {
    fill: #1b1838;
  }
  .eye {
    fill: #8ff0ff;
  }
  .smile {
    fill: none;
    stroke: #8ff0ff;
    stroke-width: 2.5;
    stroke-linecap: round;
  }
  .light {
    fill: #ff7a59;
  }
  .inked {
    stroke: #1b1838;
    stroke-width: 2.2;
  }
  .gloss {
    fill: none;
    stroke: rgb(255 255 255 / 0.75);
    stroke-width: 3;
    stroke-linecap: round;
  }
  .glow {
    fill: color-mix(in srgb, var(--bot) 18%, transparent);
  }
  .star {
    fill: #ffd166;
    stroke: #1b1838;
    stroke-width: 1.8;
    stroke-linejoin: round;
  }
  .outline {
    fill: none;
    stroke: var(--ink-faint);
    stroke-width: 3;
    stroke-dasharray: 6 5;
  }
  .q {
    fill: var(--ink-faint);
    font-family: var(--font-heading);
    font-size: 26px;
    font-weight: 700;
  }
</style>
