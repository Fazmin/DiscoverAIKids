<!-- Tier 1 home: twelve island Worlds along a winding trail. `theme` is an
     unlocked map theme (map-sunset · map-night · map-candy), or null for the sunny sea. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import type { ModuleCard, TierMap } from '$lib/api/types';
  import { sfx } from '$lib/sound';
  import { LINES, voice } from '$lib/voice';
  import Bit from './Bit.svelte';
  import Icon from './Icon.svelte';
  import Stars from './Stars.svelte';

  let { map, avatarColor, theme = null }: { map: TierMap; avatarColor: string; theme?: string | null } = $props();

  // Everything on the map is laid out in map units (the map is W units wide), and the
  // islands are sized in the same units (--u in the CSS), so the trail, the islands and
  // their labels line up at every window size. Each point is the centre of an island's
  // circle; its label hangs below. Columns leave equal margins left and right.
  const W = 1000;
  const H = 770;
  const cols = [140, 380, 620, 860];
  const rows = [130, 365, 600];

  function pos(i: number) {
    const r = Math.floor(i / 4);
    const c = i % 4;
    return { x: r % 2 === 0 ? cols[c] : cols[3 - c], y: rows[r] };
  }

  const trail = $derived.by(() => {
    const pts = map.modules.map((_, i) => pos(i));
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (a.y === b.y) {
        const lift = i % 2 ? -42 : 42;
        d += ` C ${a.x + (b.x - a.x) / 3} ${a.y + lift}, ${a.x + (2 * (b.x - a.x)) / 3} ${b.y + lift}, ${b.x} ${b.y}`;
      } else {
        // Down to the next row: a loop out past the end island's label, still well
        // inside the map's edge (its widest point is 3/4 of the way to the controls).
        const dir = a.x > W / 2 ? 1 : -1;
        d += ` C ${a.x + 135 * dir} ${a.y + 60}, ${b.x + 135 * dir} ${b.y - 60}, ${b.x} ${b.y}`;
      }
    }
    return d;
  });

  // Bring "you are here" into view when it sits below the fold.
  let mapEl: HTMLDivElement | undefined = $state();
  $effect(() => {
    void map.currentModuleId;
    const t = setTimeout(() => {
      const here = mapEl?.querySelector('.island.here');
      if (!here) return;
      const r = here.getBoundingClientRect();
      if (r.bottom + 40 > window.innerHeight) {
        const reduced = document.documentElement.dataset.motion === 'reduced';
        here.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
        window.scrollBy({ top: 60, behavior: reduced ? 'auto' : 'smooth' });
      }
    }, 700);
    return () => clearTimeout(t);
  });

  let hint = $state<{ id: string; text: string } | null>(null);
  let hintTimer: ReturnType<typeof setTimeout>;

  function needs(m: ModuleCard): string {
    if (m.status === 'soon') return `World ${m.number} is coming soon!`;
    const before = map.modules.filter((x) => x.number < m.number && x.status !== 'soon' && !['completed', 'mastered'].includes(x.status));
    const blocker = before.at(-1) ?? before[0];
    return blocker ? `Finish World ${blocker.number} first!` : 'Keep exploring to open this World!';
  }

  function open(m: ModuleCard) {
    if (m.status === 'locked' || m.status === 'soon') {
      sfx.soft();
      clearTimeout(hintTimer);
      hint = { id: m.id, text: needs(m) };
      voice(m.status === 'soon' ? LINES.mapSoon : LINES.mapLocked);
      hintTimer = setTimeout(() => (hint = null), 2600);
      return;
    }
    sfx.pop();
    void goto(`/module/${m.id}`);
  }
</script>

<div class="map {theme ?? 'map-sunny'}" style="aspect-ratio: {W} / {H}" bind:this={mapEl}>
  <svg viewBox="0 0 {W} {H}" class="scenery" aria-hidden="true">
    <defs>
      <pattern id="waves" width="140" height="70" patternUnits="userSpaceOnUse">
        <path d="M10 22 q12 -8 24 0 t24 0" class="wave" />
        <path d="M80 56 q12 -8 24 0 t24 0" class="wave" />
      </pattern>
    </defs>
    <rect x="0" y="0" width={W} height={H} fill="url(#waves)" class="waves" />
    {#if theme === 'map-night'}
      {#each Array.from({ length: 34 }, (_, k) => k) as k}
        <circle class="star" cx={(k * 293) % W} cy={(k * 157) % H} r={k % 3 === 0 ? 2.6 : 1.6} style="animation-delay: {(k % 7) * 0.4}s" />
      {/each}
    {/if}
    <path d={trail} class="trail-shadow" />
    <path d={trail} class="trail" />
  </svg>

  {#each map.modules as m, i (m.id)}
    {const p = $derived(pos(i))}
    {const isHere = $derived(map.currentModuleId === m.id)}
    <button
      class={[`island status-${m.status}`, { here: isHere, wiggle: hint?.id === m.id }]}
      style="left: {(p.x / W) * 100}%; top: {(p.y / H) * 100}%; --c: {m.color}; animation-delay: {i * 50}ms"
      onclick={() => open(m)}
      aria-label="World {m.number}: {m.title}{m.status === 'locked' ? ' (locked)' : m.status === 'soon' ? ' (coming soon)' : ''}"
    >
      <span class="blob">
        <span class="icon emoji">{m.icon}</span>
        <span class="num">{m.number}</span>
        {#if m.status === 'locked'}<span class="tag lock"><Icon name="lock" size={18} /></span>{/if}
        {#if m.status === 'soon'}<span class="tag soon">Soon</span>{/if}
        {#if m.status === 'completed' || m.status === 'mastered'}<span class="tag done"><Icon name="check" size={18} /></span>{/if}
      </span>
      <span class="title"><span>{m.title}</span></span>
      {#if m.status === 'mastered'}
        <span class="stars"><Stars value={m.quizBestStars} size={17} /></span>
      {:else if m.status === 'inProgress'}
        <span class="mini-progress"><span style="width: {(m.lessonsDone / Math.max(1, m.lessonsTotal)) * 100}%"></span></span>
      {/if}
      {#if isHere}
        <span class="bit-here"><Bit size={66} mood="wave" color={avatarColor} label="You are here" /></span>
      {/if}
      {#if hint?.id === m.id}<span class="hint" role="status">{hint.text}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .map {
    /* map theme: sea colour, two soft glows, waves */
    --sea: var(--sky);
    --glow-a: var(--sky);
    --glow-b: var(--mint);
    position: relative;
    width: 100%;
    container-type: inline-size;
    /* One map unit (the map is 1000 units wide): positions (in %) and island sizes (in
       --u) share one scale. cqi resolves where --u is used, inside this container. */
    --u: calc(100cqi / 1000);
    border-radius: var(--radius-lg);
    background:
      radial-gradient(60% 70% at 30% 20%, color-mix(in srgb, var(--glow-a) 20%, transparent), transparent 70%),
      radial-gradient(60% 60% at 80% 90%, color-mix(in srgb, var(--glow-b) 16%, transparent), transparent 70%),
      color-mix(in srgb, var(--sea) 10%, var(--surface));
    box-shadow: var(--shadow), inset 0 0 0 1px color-mix(in srgb, var(--sea) 20%, transparent);
    overflow: visible;
  }
  .map.map-sunset {
    --sea: var(--coral);
    --glow-a: var(--sun);
    --glow-b: var(--coral);
  }
  .map.map-candy {
    --sea: #f06bc8;
    --glow-a: #b18cff;
    --glow-b: #ff9fd6;
  }
  .map.map-night {
    --sea: #5b5bd6;
    --glow-a: #8f8cff;
    --glow-b: #3fb8e8;
    background:
      radial-gradient(60% 70% at 30% 20%, rgb(143 140 255 / 0.28), transparent 70%),
      radial-gradient(60% 60% at 80% 90%, rgb(63 184 232 / 0.18), transparent 70%),
      #1b2150;
  }
  :global([data-theme='dark']) .map {
    background:
      radial-gradient(60% 70% at 30% 20%, color-mix(in srgb, var(--glow-a) 12%, transparent), transparent 70%),
      radial-gradient(60% 60% at 80% 90%, color-mix(in srgb, var(--glow-b) 10%, transparent), transparent 70%),
      color-mix(in srgb, var(--sea) 8%, #141a3a);
  }
  .star {
    fill: #fff6c8;
    opacity: 0.8;
    animation: twinkle 3.2s ease-in-out infinite;
  }
  @keyframes twinkle {
    50% {
      opacity: 0.25;
    }
  }
  .scenery {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
  .wave {
    fill: none;
    stroke: color-mix(in srgb, var(--sea) 38%, transparent);
    stroke-width: 3;
    stroke-linecap: round;
  }
  :global([data-theme='dark']) .wave {
    stroke: color-mix(in srgb, var(--sea) 16%, transparent);
  }
  .trail,
  .trail-shadow {
    fill: none;
    stroke-linecap: round;
  }
  .trail-shadow {
    stroke: color-mix(in srgb, var(--surface) 80%, transparent);
    stroke-width: 22;
  }
  .trail {
    stroke: color-mix(in srgb, var(--sun-deep) 55%, var(--surface));
    stroke-width: 6;
    stroke-dasharray: 2 16;
  }
  :global([data-theme='dark']) .trail-shadow {
    stroke: rgb(255 255 255 / 0.06);
  }
  .island {
    position: absolute;
    z-index: 1;
    /* Centre the circle (not the whole island) on its point. A separate translate keeps
       it centred while the pop-in animation (which sets transform) plays. */
    translate: -50% calc(var(--u) * -56);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(var(--u) * 9);
    width: calc(var(--u) * 210);
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    cursor: pointer;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .blob {
    position: relative;
    display: grid;
    place-items: center;
    width: calc(var(--u) * 112);
    height: calc(var(--u) * 112);
    border-radius: 46% 54% 50% 50% / 52% 48% 52% 48%;
    background:
      radial-gradient(circle at 32% 28%, color-mix(in srgb, var(--c) 30%, white) 0%, transparent 55%),
      var(--c);
    box-shadow:
      0 calc(var(--u) * 9) 0 color-mix(in srgb, var(--c) 62%, #1e2245),
      0 calc(var(--u) * 16) calc(var(--u) * 28) rgb(var(--shadow-color) / 0.25);
    transition: transform var(--dur) var(--ease-spring);
  }
  .island:hover .blob,
  .island:focus-visible .blob {
    transform: translateY(-6px) scale(1.04);
  }
  .icon {
    font-size: calc(var(--u) * 50);
    filter: drop-shadow(0 3px 2px rgb(0 0 0 / 0.2));
  }
  .num {
    position: absolute;
    top: calc(var(--u) * -6);
    left: calc(var(--u) * -6);
    display: grid;
    place-items: center;
    width: calc(var(--u) * 36);
    height: calc(var(--u) * 36);
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: calc(var(--u) * 18);
    box-shadow: var(--shadow-sm);
  }
  .tag {
    position: absolute;
    bottom: calc(var(--u) * -8);
    right: calc(var(--u) * -8);
    display: grid;
    place-items: center;
    min-width: calc(var(--u) * 34);
    height: calc(var(--u) * 34);
    padding: 0 calc(var(--u) * 9);
    border-radius: 999px;
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: calc(var(--u) * 14);
    box-shadow: var(--shadow-sm);
  }
  .lock {
    background: var(--surface);
    color: var(--ink-soft);
  }
  .soon {
    background: var(--surface);
    color: var(--ink-soft);
  }
  .done {
    background: var(--mint);
    color: var(--mint-ink);
  }
  /* Long names wrap into two even lines; each line gets its own snug background. */
  .title {
    max-width: calc(var(--u) * 176);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: max(15px, calc(var(--u) * 18.5));
    line-height: 1.5;
    text-align: center;
    text-wrap: balance;
  }
  .title span {
    padding: calc(var(--u) * 2.5) calc(var(--u) * 11);
    border-radius: calc(var(--u) * 11);
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  /* Locked Worlds are muted but solid, so the trail passes neatly behind them. */
  .status-locked .blob,
  .status-soon .blob {
    background:
      radial-gradient(circle at 32% 28%, rgb(255 255 255 / 0.45) 0%, transparent 55%),
      color-mix(in srgb, var(--c) 22%, var(--surface-2));
    filter: grayscale(0.55);
    box-shadow: 0 calc(var(--u) * 8) 0 rgb(var(--shadow-color) / 0.14);
  }
  :global([data-theme='dark']) .status-locked .blob,
  :global([data-theme='dark']) .status-soon .blob {
    background:
      radial-gradient(circle at 32% 28%, rgb(255 255 255 / 0.12) 0%, transparent 55%),
      color-mix(in srgb, var(--c) 26%, var(--surface-2));
  }
  .status-locked .icon,
  .status-soon .icon {
    opacity: 0.5;
    filter: grayscale(1);
  }
  .status-locked .title,
  .status-soon .title {
    color: var(--ink-faint);
  }
  .here .blob {
    animation: here-glow 2.2s ease-in-out infinite;
  }
  .bit-here {
    position: absolute;
    top: calc(var(--u) * -60);
    right: calc(var(--u) * 4);
    pointer-events: none;
    animation: pop-in var(--dur-slow) var(--ease-spring) 300ms both;
  }
  .mini-progress {
    width: calc(var(--u) * 90);
    height: 8px;
    border-radius: 9px;
    background: color-mix(in srgb, var(--surface) 70%, transparent);
    overflow: hidden;
  }
  .mini-progress span {
    display: block;
    height: 100%;
    background: var(--c);
    border-radius: inherit;
  }
  .stars {
    margin-top: calc(var(--u) * -4);
  }
  .hint {
    position: absolute;
    top: 100%;
    margin-top: 10px;
    white-space: nowrap;
    padding: 10px 16px;
    border-radius: 16px;
    background: var(--ink);
    color: var(--bg);
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: 17px;
    z-index: 5;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .wiggle .blob {
    animation: wiggle 0.5s ease;
  }
  @keyframes here-glow {
    0%, 100% { box-shadow: 0 10px 0 color-mix(in srgb, var(--c) 62%, #1e2245), 0 0 0 0 color-mix(in srgb, var(--c) 50%, transparent); }
    50% { box-shadow: 0 10px 0 color-mix(in srgb, var(--c) 62%, #1e2245), 0 0 0 16px transparent; }
  }
</style>
