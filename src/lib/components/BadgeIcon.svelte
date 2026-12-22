<!-- A badge as a sticker (Explorers) or a medal (Innovators). Unearned ones are soft silhouettes. -->
<script lang="ts">
  let { icon, color, size = 96, earned = true, label }: { icon: string; color: string; size?: number; earned?: boolean; label?: string } = $props();
</script>

<span
  class={['badge', { locked: !earned }]}
  style="--c: {color}; --s: {size}px"
  role="img"
  aria-label={label ?? (earned ? 'Badge' : 'Badge not earned yet')}
>
  <span class="ring"></span>
  <span class="face emoji">{icon}</span>
</span>

<style>
  .badge {
    position: relative;
    display: inline-grid;
    place-items: center;
    width: var(--s);
    height: var(--s);
    flex: none;
  }
  .ring {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background:
      radial-gradient(circle at 30% 25%, color-mix(in srgb, var(--c) 35%, white), transparent 60%),
      var(--c);
    border: calc(var(--s) * 0.07) solid white;
    box-shadow:
      0 calc(var(--s) * 0.06) calc(var(--s) * 0.16) rgb(var(--shadow-color) / 0.22),
      inset 0 calc(var(--s) * -0.05) 0 rgb(0 0 0 / 0.12);
  }
  :global([data-theme='dark']) .ring {
    border-color: color-mix(in srgb, var(--c) 30%, #f3f1ff);
  }
  :global([data-tier='2']) .ring {
    border-width: calc(var(--s) * 0.045);
    border-color: color-mix(in srgb, var(--c) 45%, white);
  }
  .face {
    position: relative;
    font-size: calc(var(--s) * 0.46);
    filter: drop-shadow(0 2px 2px rgb(0 0 0 / 0.18));
  }
  .locked .ring {
    background: var(--surface-2);
    border-color: var(--line);
    box-shadow: inset 0 0 0 2px var(--line);
  }
  .locked .face {
    filter: grayscale(1) opacity(0.35);
  }
</style>
