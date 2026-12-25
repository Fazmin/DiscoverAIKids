<!--
  Captions for Bit's spoken guidance ("Tap the glowing island…"), which isn't written
  anywhere on screen, so a child who can't hear it still knows what to do. Screen
  readers skip it: the same words are already being spoken aloud.
-->
<script lang="ts">
  import { narration } from '$lib/narration.svelte';
</script>

{#if narration.caption}
  {#key narration.caption}
    <p class="caption" aria-hidden="true">{narration.caption}</p>
  {/key}
{/if}

<style>
  .caption {
    position: fixed;
    left: 50%;
    bottom: 22px;
    z-index: 900;
    transform: translateX(-50%);
    max-width: min(760px, calc(100vw - 48px));
    margin: 0;
    padding: 12px 22px;
    border-radius: 18px;
    background: rgb(20 22 46 / 0.9);
    color: #fff;
    font-family: var(--font-heading);
    font-size: var(--fs-body);
    font-weight: 500;
    line-height: 1.35;
    text-align: center;
    box-shadow: var(--pop);
    pointer-events: none;
    animation: rise var(--dur) var(--ease-out) both;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translate(-50%, 8px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .caption {
      animation: none;
    }
  }
  :global([data-motion='reduced']) .caption {
    animation: none;
  }
  /* Phones: clear of the buttons along the bottom. */
  @media (max-width: 640px) {
    .caption {
      bottom: calc(104px + env(safe-area-inset-bottom));
      width: max-content;
      max-width: calc(100vw - 28px);
      padding: 10px 16px;
    }
  }
</style>
