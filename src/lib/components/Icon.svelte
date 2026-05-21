<!-- Small line icons drawn inline, so the app needs no icon font or network. -->
<script lang="ts" module>
  export type IconName =
    | 'back' | 'next' | 'close' | 'speaker' | 'speaker-off' | 'sun' | 'moon' | 'lock' | 'check'
    | 'star' | 'home' | 'settings' | 'trophy' | 'users' | 'play' | 'retry' | 'sparkle' | 'info'
    | 'clock' | 'shield' | 'map' | 'grid' | 'book' | 'bolt' | 'wand' | 'flag' | 'print';
</script>

<script lang="ts">
  let { name, size = 24, label }: { name: IconName; size?: number; label?: string } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : true}
>
  {#if name === 'back'}<path d="M15 18l-6-6 6-6" />
  {:else if name === 'next'}<path d="M9 6l6 6-6 6" />
  {:else if name === 'close'}<path d="M18 6L6 18M6 6l12 12" />
  {:else if name === 'speaker'}<path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13" />
  {:else if name === 'speaker-off'}<path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M22 9l-6 6M16 9l6 6" />
  {:else if name === 'sun'}<circle cx="12" cy="12" r="4.2" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  {:else if name === 'moon'}<path d="M20.5 13.2A8.5 8.5 0 1110.8 3.5a6.6 6.6 0 009.7 9.7z" />
  {:else if name === 'lock'}<rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V7.5a4 4 0 018 0V11" />
  {:else if name === 'check'}<path d="M20 6L9 17l-5-5" />
  {:else if name === 'star'}<path fill="currentColor" stroke-width="1.5" d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" />
  {:else if name === 'home'}<path d="M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />
  {:else if name === 'settings'}<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1.5 14h5M9.5 8h5M17.5 16h5" />
  {:else if name === 'trophy'}<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" />
  {:else if name === 'users'}<circle cx="9" cy="8" r="4" /><path d="M2 21v-1a6 6 0 0112 0v1M16 3.5a4 4 0 010 8M22 21v-1a6 6 0 00-4-5.6" />
  {:else if name === 'play'}<path fill="currentColor" d="M7 4.5v15l13-7.5z" />
  {:else if name === 'retry'}<path d="M3 12a9 9 0 0115.5-6.2L21 8.5M21 3v5.5h-5.5M21 12a9 9 0 01-15.5 6.2L3 15.5M3 21v-5.5h5.5" />
  {:else if name === 'sparkle'}<path fill="currentColor" stroke-width="1.2" d="M12 2.5l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
  {:else if name === 'info'}<circle cx="12" cy="12" r="9.5" /><path d="M12 11v6M12 7.5v.5" />
  {:else if name === 'clock'}<circle cx="12" cy="12" r="9.5" /><path d="M12 7v5l3 2" />
  {:else if name === 'book'}<path d="M4 4.5A1.5 1.5 0 015.5 3H11v17H5.5A1.5 1.5 0 014 18.5zM20 4.5A1.5 1.5 0 0018.5 3H13v17h5.5a1.5 1.5 0 001.5-1.5z" />
  {:else if name === 'bolt'}<path d="M13 2L4.5 13.5H12L11 22l8.5-11.5H12z" />
  {:else if name === 'wand'}<path d="M4 20L15 9M13 7l4 4" /><path d="M18 2.5v3M16.5 4h3M20.5 7.5v2M19.5 8.5h2M9 3v2M8 4h2" />
  {:else if name === 'flag'}<path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  {:else if name === 'print'}<path d="M6 9V3h12v6M6 18H4a1 1 0 01-1-1v-6a2 2 0 012-2h14a2 2 0 012 2v6a1 1 0 01-1 1h-2" /><rect x="6" y="14" width="12" height="7" rx="1" />
  {:else if name === 'shield'}<path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z" />
  {:else if name === 'map'}<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20" />
  {:else if name === 'grid'}<rect x="3" y="3" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
  {/if}
</svg>
