<!-- Tier 1 home: twelve island Worlds along a winding trail. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import type { ModuleCard, TierMap } from '$lib/api/types';
  import { sfx } from '$lib/sound';
  import Bit from './Bit.svelte';
  import Icon from './Icon.svelte';
  import Stars from './Stars.svelte';

  let { map, avatarColor }: { map: TierMap; avatarColor: string } = $props();

  const W = 1000;
  const H = 660;
  const cols = [125, 375, 625, 875];
  const rows = [105, 335, 565];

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
        const dir = a.x > W / 2 ? 1 : -1;
        d += ` C ${a.x + 115 * dir} ${a.y}, ${b.x + 115 * dir} ${b.y}, ${b.x} ${b.y}`;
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
      hintTimer = setTimeout(() => (hint = null), 2600);
      return;
    }
    sfx.pop();
    void goto(`/module/${m.id}`);
  }
</script>

<div class="map" style="aspect-ratio: {W} / {H}" bind:this={mapEl}>
  <svg viewBox="0 0 {W} {H}" class="scenery" aria-hidden="true">
    <defs>
      <pattern id="waves" width="140" height="70" patternUnits="userSpaceOnUse">
        <path d="M10 22 q12 -8 24 0 t24 0" class="wave" />
        <path d="M80 56 q12 -8 24 0 t24 0" class="wave" />
      </pattern>
    </defs>
    <rect x="0" y="0" width={W} height={H} fill="url(#waves)" class="waves" />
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
      <span class="title">{m.title}</span>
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
    position: relative;
    width: 100%;
    border-radius: var(--radius-lg);
    background:
      radial-gradient(60% 70% at 30% 20%, color-mix(in srgb, var(--sky) 20%, transparent), transparent 70%),
      radial-gradient(60% 60% at 80% 90%, color-mix(in srgb, var(--mint) 16%, transparent), transparent 70%),
      color-mix(in srgb, var(--sky) 10%, var(--surface));
    box-shadow: var(--shadow), inset 0 0 0 1px color-mix(in srgb, var(--sky) 20%, transparent);
    overflow: visible;
  }
  :global([data-theme='dark']) .map {
    background:
      radial-gradient(60% 70% at 30% 20%, rgb(99 201 242 / 0.12), transparent 70%),
      radial-gradient(60% 60% at 80% 90%, rgb(78 211 154 / 0.1), transparent 70%),
      #141a3a;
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
    stroke: color-mix(in srgb, var(--sky) 38%, transparent);
    stroke-width: 3;
    stroke-linecap: round;
  }
  :global([data-theme='dark']) .wave {
    stroke: rgb(99 201 242 / 0.16);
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
    transform: translate(-50%, -38%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    width: 180px;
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
    width: 118px;
    height: 118px;
    border-radius: 46% 54% 50% 50% / 52% 48% 52% 48%;
    background:
      radial-gradient(circle at 32% 28%, color-mix(in srgb, var(--c) 30%, white) 0%, transparent 55%),
      var(--c);
    box-shadow:
      0 10px 0 color-mix(in srgb, var(--c) 62%, #1e2245),
      0 18px 30px rgb(var(--shadow-color) / 0.25);
    transition: transform var(--dur) var(--ease-spring);
  }
  .island:hover .blob,
  .island:focus-visible .blob {
    transform: translateY(-6px) scale(1.04);
  }
  .icon {
    font-size: 52px;
    filter: drop-shadow(0 3px 2px rgb(0 0 0 / 0.2));
  }
  .num {
    position: absolute;
    top: -6px;
    left: -6px;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 19px;
    box-shadow: var(--shadow-sm);
  }
  .tag {
    position: absolute;
    bottom: -8px;
    right: -8px;
    display: grid;
    place-items: center;
    min-width: 36px;
    height: 36px;
    padding: 0 10px;
    border-radius: 999px;
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 15px;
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
  .title {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 19px;
    line-height: 1.15;
    text-align: center;
    padding: 4px 12px;
    border-radius: 12px;
    background: color-mix(in srgb, var(--surface) 82%, transparent);
    backdrop-filter: blur(2px);
  }
  .status-locked .blob,
  .status-soon .blob {
    filter: grayscale(0.85) opacity(0.55);
    box-shadow: 0 8px 0 rgb(var(--shadow-color) / 0.15);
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
    top: -58px;
    right: -6px;
    pointer-events: none;
    animation: pop-in var(--dur-slow) var(--ease-spring) 300ms both;
  }
  .mini-progress {
    width: 90px;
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
    margin-top: -4px;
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
