<!--
  A Mix-a-Monster creature drawn from parts (World 8). Each part is drawn twice: once
  thick in dark ink and once filled on top, which gives the whole shape one clean outline.
  Parts that are not picked yet show as dashed outlines.
-->
<script lang="ts">
  import { colorCss } from './monster';

  let {
    head = null,
    body = null,
    legs = null,
    color = null,
    size = 240,
    label = 'Your monster',
  }: { head?: string | null; body?: string | null; legs?: string | null; color?: string | null; size?: number; label?: string } = $props();

  const INK = '#1e2245';
  const fill = $derived(color ? colorCss(color) : '#d9d4e8');
</script>

{#snippet headShape(id: string)}
  {#if id === 'cat'}
    <path d="M76 66 L82 12 L116 40 Z" />
    <path d="M164 66 L158 12 L124 40 Z" />
    <circle cx="120" cy="78" r="48" />
  {:else if id === 'bug'}
    <circle cx="120" cy="78" r="48" />
  {:else if id === 'dragon'}
    <circle cx="120" cy="76" r="48" />
    <ellipse cx="120" cy="100" rx="36" ry="22" />
  {:else}
    <path d="M78 50 L74 18 L100 36 Z" />
    <path d="M162 50 L166 18 L140 36 Z" />
    <circle cx="120" cy="80" r="48" />
  {/if}
{/snippet}

{#snippet bodyShape(id: string)}
  {#if id === 'fluffy'}
    <ellipse cx="120" cy="165" rx="60" ry="46" />
    {#each [[66, 150], [80, 124], [108, 114], [138, 114], [162, 126], [176, 152], [170, 182], [146, 204], [120, 210], [94, 204], [70, 184]] as [x, y] (`${x}-${y}`)}
      <circle cx={x} cy={y} r="20" />
    {/each}
  {:else if id === 'shell'}
    <path d="M52 190 Q52 112 120 112 Q188 112 188 190 Z" />
    <ellipse cx="120" cy="192" rx="72" ry="16" />
  {:else}
    <ellipse cx="120" cy="163" rx="68" ry="52" />
  {/if}
{/snippet}

<svg viewBox="0 0 240 280" width={size} height={size * (280 / 240)} role="img" aria-label={label} style="--m: {fill}">
  <ellipse cx="120" cy="272" rx="70" ry="6" fill="rgb(30 34 69 / 0.12)" />

  <!-- legs -->
  {#if legs === 'duck'}
    <path d="M92 200 V252 M148 200 V252" stroke="#f59f00" stroke-width="9" stroke-linecap="round" />
    <path d="M70 262 L92 246 L114 262 Q92 270 70 262 Z M126 262 L148 246 L170 262 Q148 270 126 262 Z" fill="#f59f00" stroke={INK} stroke-width="3" stroke-linejoin="round" />
  {:else if legs === 'ant'}
    <g fill="none" stroke={INK} stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M88 185 L52 200 L40 240 M92 200 L62 225 L58 262 M102 212 L86 242 L90 270" />
      <path d="M152 185 L188 200 L200 240 M148 200 L178 225 L182 262 M138 212 L154 242 L150 270" />
    </g>
  {:else if legs === 'wheels'}
    <rect x="80" y="222" width="80" height="10" rx="5" fill={INK} />
    {#each [82, 158] as x (x)}
      <circle cx={x} cy="246" r="24" fill={INK} />
      <circle cx={x} cy="246" r="10" fill="#c9cde0" />
    {/each}
  {:else if legs === 'tentacles'}
    <g stroke={INK} stroke-width="4" stroke-linejoin="round" style="fill: var(--m)">
      {#each [80, 107, 133, 160] as x (x)}
        <path d="M{x - 11} 196 C{x - 15} 224 {x + 8} 236 {x} 256 Q{x - 4} 272 {x + 12} 266 C{x + 20} 240 {x + 2} 224 {x + 11} 196 Z" />
      {/each}
    </g>
  {:else}
    <path d="M92 205 V262 M148 205 V262" class="todo" />
  {/if}

  <!-- body -->
  {#if body}
    <g fill={INK} stroke={INK} stroke-width="10" stroke-linejoin="round">{@render bodyShape(body)}</g>
    <g style="fill: var(--m)">{@render bodyShape(body)}</g>
    {#if body === 'shell'}
      <path
        d="M120 126 L146 141 L146 170 L120 185 L94 170 L94 141 Z M94 141 L66 133 M146 141 L174 133 M94 170 L60 180 M146 170 L180 180 M120 126 L120 113 M120 185 L120 196"
        fill="none"
        stroke={INK}
        stroke-opacity="0.35"
        stroke-width="4"
        stroke-linejoin="round"
      />
    {:else if body === 'stripes'}
      <path d="M76 132 Q88 160 74 190 M104 116 Q114 160 102 212 M136 116 Q126 160 138 212 M164 132 Q152 160 166 190" fill="none" stroke={INK} stroke-opacity="0.4" stroke-width="9" stroke-linecap="round" />
    {:else if body === 'spots'}
      {#each [[90, 145, 10], [130, 135, 8], [155, 165, 11], [105, 185, 9], [140, 195, 7], [80, 175, 6]] as [x, y, r] (`${x}-${y}`)}
        <circle cx={x} cy={y} {r} fill={INK} fill-opacity="0.25" />
      {/each}
    {:else if body === 'fluffy'}
      <ellipse cx="120" cy="168" rx="34" ry="26" fill="#ffffff" fill-opacity="0.35" />
    {/if}
  {:else}
    <ellipse cx="120" cy="165" rx="64" ry="50" class="todo" />
  {/if}

  <!-- head -->
  {#if head}
    {#if head === 'dragon'}
      <path d="M92 44 Q74 26 70 2 Q88 14 104 36 Z M148 44 Q166 26 170 2 Q152 14 136 36 Z" fill="#f1e7d0" stroke={INK} stroke-width="4" stroke-linejoin="round" />
    {:else if head === 'bug'}
      <path d="M106 38 L88 8 M134 38 L152 8" stroke={INK} stroke-width="5" stroke-linecap="round" />
      <circle cx="88" cy="8" r="8" stroke={INK} stroke-width="3" style="fill: var(--m)" />
      <circle cx="152" cy="8" r="8" stroke={INK} stroke-width="3" style="fill: var(--m)" />
    {/if}
    <g fill={INK} stroke={INK} stroke-width="10" stroke-linejoin="round">{@render headShape(head)}</g>
    <g style="fill: var(--m)">{@render headShape(head)}</g>

    {#if head === 'cat'}
      <path d="M86 50 L88 24 L106 40 Z M154 50 L152 24 L134 40 Z" fill="#ffc9c9" />
      <ellipse cx="102" cy="76" rx="7" ry="9" fill={INK} />
      <ellipse cx="138" cy="76" rx="7" ry="9" fill={INK} />
      <circle cx="104" cy="73" r="2.5" fill="#ffffff" />
      <circle cx="140" cy="73" r="2.5" fill="#ffffff" />
      <path d="M114 92 L126 92 L120 99 Z" fill="#f783ac" />
      <path d="M120 99 Q114 108 106 104 M120 99 Q126 108 134 104 M92 96 L62 90 M92 102 L62 106 M148 96 L178 90 M148 102 L178 106" fill="none" stroke={INK} stroke-width="3" stroke-linecap="round" />
    {:else if head === 'bug'}
      <circle cx="100" cy="74" r="15" fill="#ffffff" stroke={INK} stroke-width="3" />
      <circle cx="140" cy="74" r="15" fill="#ffffff" stroke={INK} stroke-width="3" />
      <circle cx="103" cy="77" r="7" fill={INK} />
      <circle cx="137" cy="77" r="7" fill={INK} />
      <path d="M104 100 Q120 114 136 100" fill="none" stroke={INK} stroke-width="4" stroke-linecap="round" />
    {:else if head === 'dragon'}
      <ellipse cx="100" cy="66" rx="10" ry="8" fill="#ffd43b" stroke={INK} stroke-width="3" />
      <ellipse cx="140" cy="66" rx="10" ry="8" fill="#ffd43b" stroke={INK} stroke-width="3" />
      <ellipse cx="100" cy="66" rx="2.5" ry="6" fill={INK} />
      <ellipse cx="140" cy="66" rx="2.5" ry="6" fill={INK} />
      <circle cx="110" cy="100" r="3.5" fill={INK} />
      <circle cx="130" cy="100" r="3.5" fill={INK} />
      <path d="M100 112 Q120 121 140 112" fill="none" stroke={INK} stroke-width="3" stroke-linecap="round" />
    {:else}
      <ellipse cx="120" cy="84" rx="40" ry="34" fill="#ffffff" fill-opacity="0.35" />
      <circle cx="102" cy="78" r="17" fill="#ffffff" stroke={INK} stroke-width="3" />
      <circle cx="138" cy="78" r="17" fill="#ffffff" stroke={INK} stroke-width="3" />
      <circle cx="102" cy="80" r="8" fill={INK} />
      <circle cx="138" cy="80" r="8" fill={INK} />
      <path d="M112 96 L128 96 L120 110 Z" fill="#f59f00" stroke={INK} stroke-width="2" stroke-linejoin="round" />
    {/if}
  {:else}
    <circle cx="120" cy="78" r="48" class="todo" />
  {/if}
</svg>

<style>
  .todo {
    fill: none;
    stroke: var(--ink-faint);
    stroke-width: 4;
    stroke-dasharray: 10 8;
    stroke-linecap: round;
  }
</style>
