<!-- A simple cat face (100 × 100) whose clues, the ears and whiskers, can be lit up. -->
<script lang="ts">
  let { fur = '#ffb52e', x = 0, y = 0, size = 100, lit = null }: { fur?: string; x?: number; y?: number; size?: number; lit?: 'ears' | 'whiskers' | 'fur' | null } = $props();
</script>

<g transform="translate({x} {y}) scale({size / 100})" class={['cat', lit]}>
  <g class="ears">
    <path d="M16 46L20 8L46 28Z" fill={fur} />
    <path d="M84 46L80 8L54 28Z" fill={fur} />
  </g>
  <ellipse cx="50" cy="56" rx="38" ry="33" fill={fur} class="head" />
  <circle cx="36" cy="52" r="5" class="ink" />
  <circle cx="64" cy="52" r="5" class="ink" />
  <path d="M45 62H55L50 68Z" class="nose" />
  <path d="M50 68Q44 76 39 71M50 68Q56 76 61 71" class="line" />
  <path d="M28 62L4 57M28 68L5 71M72 62L96 57M72 68L95 71" class="line whiskers" />
</g>

<style>
  .ears path,
  .head {
    stroke: #1b1838;
    stroke-width: 3.5;
  }
  .ink {
    fill: #1b1838;
  }
  .nose {
    fill: #ff6b8b;
    stroke: #1b1838;
    stroke-width: 2.5;
  }
  .line {
    fill: none;
    stroke: #1b1838;
    stroke-width: 2.8;
  }
  :global([data-theme='dark']) .whiskers {
    stroke: var(--edge);
  }
  .ears path,
  .whiskers {
    transition: stroke var(--dur);
  }
  .cat.ears .ears path {
    stroke: var(--primary);
    stroke-width: 7;
  }
  .cat.whiskers .whiskers {
    stroke: var(--primary);
    stroke-width: 6;
  }
  .cat.fur .head {
    stroke: var(--primary);
    stroke-width: 7;
  }
</style>
