<!-- Tier 1 home: twelve island Worlds along a winding trail, drawn like the map inside a
     comic's cover. `theme` is an unlocked map theme (map-sunset · map-night · map-candy),
     or null for the sunny sea. -->
<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import { goto } from '$lib/nav';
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
  // A phone gets the same trail folded into two columns, so the islands stay big enough to tap.
  const phone = new MediaQuery('max-width: 640px');
  const W = $derived(phone.current ? 520 : 1000);
  const cols = $derived(phone.current ? [140, 380] : [140, 380, 620, 860]);
  const H = $derived(phone.current ? 1480 : 770);

  function pos(i: number) {
    const n = cols.length;
    const r = Math.floor(i / n);
    const c = i % n;
    return { x: r % 2 === 0 ? cols[c] : cols[n - 1 - c], y: 130 + r * 235 };
  }

  // Every island has its own landmark (the World's picture) and two props beside it.
  const PROPS: Record<number, [string, string]> = {
    1: ['🏠', '📱'], 2: ['⚙️', '🥪'], 3: ['📷', '🌈'], 4: ['🎵', '🎤'], 5: ['🌳', '🍌'], 6: ['⛅', '❓'],
    7: ['💭', '📖'], 8: ['🖍️', '🎵'], 9: ['🪐', '🤖'], 10: ['📺', '⭐'], 11: ['🔒', '🔑'], 12: ['🚀', '🌱'],
  };
  // Three coastlines: the sandy shore, and the land on top of it.
  const COASTS = [
    { shore: 'M8 58Q4 34 34 28Q52 8 92 12Q128 2 156 22Q192 26 192 52Q196 78 160 86Q132 102 96 96Q58 104 38 88Q10 82 8 58Z', land: 'M24 52Q24 34 48 32Q64 18 96 22Q126 14 148 30Q176 34 176 52Q172 70 146 74Q122 84 96 80Q64 86 46 74Q24 70 24 52Z' },
    { shore: 'M10 50Q12 26 48 26Q72 4 108 14Q146 6 164 28Q194 34 190 60Q190 84 152 86Q120 104 84 94Q46 102 30 82Q6 74 10 50Z', land: 'M28 48Q32 32 58 34Q78 16 108 24Q138 18 152 36Q176 40 172 58Q166 72 142 72Q116 86 86 78Q54 84 42 70Q24 62 28 48Z' },
    { shore: 'M6 54Q8 28 46 24Q80 10 112 14Q152 8 172 32Q198 42 188 66Q180 90 142 88Q104 104 72 92Q32 98 20 78Q4 70 6 54Z', land: 'M24 52Q28 34 56 34Q84 20 112 26Q144 20 158 40Q176 48 168 62Q158 74 134 72Q104 86 76 76Q46 80 36 66Q22 62 24 52Z' },
  ];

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
      if (r.bottom + 40 > document.documentElement.clientHeight) {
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

<div class="map {theme ?? 'map-sunny'}" style="aspect-ratio: {W} / {H}; --map-w: {W}" bind:this={mapEl}>
  <svg viewBox="0 0 {W} {H}" class="scenery" aria-hidden="true">
    <defs>
      <pattern id="waves" width="170" height="96" patternUnits="userSpaceOnUse">
        <path d="M14 26 q9 -11 18 0 t18 0 t18 0" class="wave" />
        <path d="M100 74 q9 -11 18 0 t18 0" class="wave" />
      </pattern>
      <pattern id="sea-dots" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <circle cx="6.5" cy="6.5" r="3" class="sea-dot" />
      </pattern>
      <linearGradient id="sea-fade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0.35" stop-color="#000" />
        <stop offset="1" stop-color="#fff" />
      </linearGradient>
      <mask id="sea-mask"><rect width={W} height={H} fill="url(#sea-fade)" /></mask>
    </defs>
    <rect width={W} height={H} fill="url(#sea-dots)" mask="url(#sea-mask)" />
    <rect width={W} height={H} fill="url(#waves)" />
    {#if theme === 'map-night'}
      {#each Array.from({ length: 26 }, (_, k) => k) as k}
        <path class="star" transform="translate({(k * 293) % W} {(k * 157) % H}) scale({k % 3 === 0 ? 1 : 0.6})" d="M0 -11L3 -3L11 0L3 3L0 11L-3 3L-11 0L-3 -3Z" style="animation-delay: {(k % 7) * 0.4}s" />
      {/each}
    {/if}
    <path d={trail} class="trail-shadow" />
    <path d={trail} class="trail" />
  </svg>
  <!-- Sea life in the gaps between islands. (On a phone there are none.) -->
  {#if !phone.current}
  <span class="sea-life emoji" style="left: 26%; top: 36%" aria-hidden="true">🐳</span>
  <span class="sea-life emoji late" style="left: 74%; top: 65.5%" aria-hidden="true">⛵</span>
  <span class="sea-life emoji late" style="left: 50%; top: 35%" aria-hidden="true">🐬</span>
  <span class="sea-life emoji" style="left: 26.5%; top: 66%" aria-hidden="true">🐙</span>
  {/if}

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
        {const coast = $derived(COASTS[i % 3])}
        <svg class="land" viewBox="0 0 200 118" aria-hidden="true">
          <g transform={i % 2 ? 'translate(200 0) scale(-1 1)' : undefined}>
            <path d={coast.shore} class="cast" />
            <path d={coast.shore} class="foam" />
            <path d={coast.shore} class="sand-edge" transform="translate(0 9)" />
            <path d={coast.shore} class="sand" />
            <path d={coast.land} class="soil" transform="translate(0 5)" />
            <path d={coast.land} class="grass" />
            <path d="M52 62l5 -8l5 8M132 66l5 -8l5 8M112 34l4 -7l4 7" class="tuft" />
          </g>
        </svg>
        <span class="prop left emoji">{PROPS[m.number]?.[0] ?? '🌴'}</span>
        <span class="prop right emoji">{PROPS[m.number]?.[1] ?? '🌴'}</span>
        <span class="icon emoji">{m.icon}</span>
        {#if m.status === 'locked' || m.status === 'soon'}
          <svg class="fog" viewBox="0 0 200 70" aria-hidden="true"><path d="M20 56Q-4 52 8 34Q14 20 34 26Q44 4 70 14Q90 -4 112 14Q138 2 150 24Q180 14 188 36Q200 54 176 58Q150 70 126 60Q100 72 74 60Q46 70 20 56Z" /></svg>
        {/if}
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
    /* map theme: the sea, its foam and its ink */
    --sea: #6fd0f8;
    --sea-ink: #1f7fc0;
    --pen: #1b1838;
    position: relative;
    width: 100%;
    container-type: inline-size;
    /* One map unit (the map is 1000 units wide): positions (in %) and island sizes (in
       --u) share one scale. cqi resolves where --u is used, inside this container. */
    --u: calc(100cqi / var(--map-w, 1000));
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--sea);
    box-shadow: var(--shadow);
    font-palette: normal;
  }
  .map.map-sunset {
    --sea: #ffb27a;
    --sea-ink: #d9532c;
  }
  .map.map-candy {
    --sea: #ffb3e1;
    --sea-ink: #c94aa5;
  }
  .map.map-night,
  :global([data-theme='dark']) .map {
    --sea: #2b2f86;
    --sea-ink: #7f8cf5;
  }
  :global([data-theme='dark']) .map.map-sunset {
    --sea: #7a2f3f;
    --sea-ink: #ff9a7a;
  }
  :global([data-theme='dark']) .map.map-candy {
    --sea: #6b2a72;
    --sea-ink: #f59ae0;
  }
  .star {
    fill: #ffe98a;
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
    border-radius: calc(var(--radius-lg) - var(--w-line));
  }
  .wave {
    fill: none;
    stroke: color-mix(in srgb, var(--sea) 45%, white);
    stroke-width: 5;
    stroke-linecap: round;
  }
  .map-night .wave,
  :global([data-theme='dark']) .wave {
    stroke: color-mix(in srgb, var(--sea) 72%, white);
  }
  .sea-dot {
    fill: var(--sea-ink);
    opacity: 0.5;
  }
  .trail,
  .trail-shadow {
    fill: none;
    stroke-linecap: round;
  }
  .trail-shadow {
    stroke: #fff6dd;
    stroke-width: 17;
  }
  .trail {
    stroke: var(--pen);
    stroke-width: 5.5;
    stroke-dasharray: 14 17;
  }
  .sea-life {
    position: absolute;
    translate: -50% -50%;
    font-size: calc(var(--u) * 50);
    animation: drift 5s ease-in-out infinite;
  }
  .late {
    animation-delay: -2.4s;
  }
  @keyframes drift {
    0%, 100% { transform: translateY(0) rotate(-3deg); }
    50% { transform: translateY(-7px) rotate(4deg); }
  }
  .island {
    position: absolute;
    z-index: 1;
    /* Centre the landmark (not the whole island) on its point. A separate translate keeps
       it centred while the pop-in animation (which sets transform) plays. */
    translate: -50% calc(var(--u) * -62);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(var(--u) * 3);
    width: calc(var(--u) * 214);
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    cursor: pointer;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .blob {
    position: relative;
    display: block;
    width: calc(var(--u) * 196);
    height: calc(var(--u) * 134);
    transition: transform var(--dur) var(--ease-spring);
  }
  .island:hover .blob,
  .island:focus-visible .blob {
    transform: translateY(-6px) scale(1.04);
  }
  .land {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;
    overflow: visible;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .cast {
    fill: none;
    stroke: color-mix(in srgb, var(--sea) 62%, var(--sea-ink));
    stroke-width: 30;
  }
  .foam {
    fill: #fff;
    stroke: #fff;
    stroke-width: 17;
  }
  .sand,
  .sand-edge {
    fill: #ffe3a6;
    stroke: var(--pen);
    stroke-width: 2.8;
  }
  .sand-edge {
    fill: #d99a4c;
  }
  .grass {
    fill: color-mix(in srgb, var(--c) 84%, white);
    stroke: var(--pen);
    stroke-width: 2.4;
  }
  .soil {
    fill: color-mix(in srgb, var(--c) 66%, var(--pen));
    stroke: var(--pen);
    stroke-width: 2.4;
  }
  .tuft {
    fill: none;
    stroke: color-mix(in srgb, var(--c) 58%, var(--pen));
    stroke-width: 2.4;
  }
  .icon {
    position: absolute;
    left: 50%;
    top: calc(var(--u) * 2);
    translate: -50% 0;
    font-size: calc(var(--u) * 92);
  }
  .prop {
    position: absolute;
    top: calc(var(--u) * 52);
    font-size: calc(var(--u) * 40);
  }
  .prop.left {
    left: calc(var(--u) * 12);
    transform: rotate(-6deg);
  }
  .prop.right {
    right: calc(var(--u) * 10);
    top: calc(var(--u) * 58);
    transform: rotate(6deg);
  }
  .fog {
    position: absolute;
    left: -3%;
    bottom: calc(var(--u) * -8);
    width: 106%;
    overflow: visible;
  }
  .fog path {
    fill: #fff;
    stroke: var(--pen);
    stroke-width: 2.8;
    stroke-linejoin: round;
  }
  .num {
    position: absolute;
    top: calc(var(--u) * 2);
    left: calc(var(--u) * 14);
    display: grid;
    place-items: center;
    width: calc(var(--u) * 38);
    height: calc(var(--u) * 38);
    border: 1.5px solid var(--pen);
    border-radius: 50%;
    background: #fff;
    color: var(--pen);
    font-family: var(--font-display);
    font-size: calc(var(--u) * 20);
    transform: rotate(-8deg);
  }
  .tag {
    position: absolute;
    bottom: calc(var(--u) * 6);
    right: calc(var(--u) * 14);
    display: grid;
    place-items: center;
    min-width: calc(var(--u) * 36);
    height: calc(var(--u) * 36);
    padding: 0 calc(var(--u) * 9);
    border: 1.5px solid var(--pen);
    border-radius: 999px;
    font-family: var(--font-display);
    font-size: calc(var(--u) * 15);
  }
  .lock,
  .soon {
    left: 50%;
    right: auto;
    translate: -50% 0;
    background: #ffd93b;
    color: var(--pen);
  }
  .done {
    background: #2ecc7a;
    color: #06281a;
  }
  /* Long names wrap into two even lines, each on its own strip of paper. */
  .title {
    max-width: calc(var(--u) * 196);
    color: var(--pen);
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: max(15px, calc(var(--u) * 19));
    line-height: 1.62;
    text-align: center;
    text-wrap: balance;
  }
  .title span {
    padding: calc(var(--u) * 3) calc(var(--u) * 11);
    border: 1.5px solid var(--pen);
    border-radius: calc(var(--u) * 7);
    background: #fff;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  /* Locked Worlds are faded prints of themselves, half hidden in cloud. */
  .status-locked .grass,
  .status-soon .grass {
    fill: color-mix(in srgb, var(--c) 26%, #d9d5ea);
  }
  .status-locked .soil,
  .status-soon .soil {
    fill: color-mix(in srgb, var(--c) 24%, #8f8bb5);
  }
  .status-locked .sand,
  .status-soon .sand {
    fill: #efeaf6;
  }
  .status-locked .sand-edge,
  .status-soon .sand-edge {
    fill: #a9a4cc;
  }
  .status-locked :is(.icon, .prop),
  .status-soon :is(.icon, .prop) {
    filter: grayscale(0.85) opacity(0.6);
  }
  .status-locked .title,
  .status-soon .title {
    color: #524d75;
  }
  .here .icon {
    animation: here-hop 1.6s var(--ease-out) infinite;
  }
  .here .title span {
    background: #ffd93b;
  }
  .bit-here {
    position: absolute;
    top: calc(var(--u) * -38);
    right: calc(var(--u) * -6);
    z-index: 2;
    pointer-events: none;
    animation: pop-in var(--dur-slow) var(--ease-spring) 300ms both;
  }
  .mini-progress {
    width: calc(var(--u) * 90);
    height: 12px;
    margin-top: calc(var(--u) * 4);
    border: 1.5px solid var(--pen);
    border-radius: 9px;
    background: #fff;
    overflow: hidden;
  }
  .mini-progress span {
    display: block;
    height: 100%;
    background: var(--c);
    border-radius: inherit;
  }
  .stars {
    margin-top: calc(var(--u) * 2);
  }
  .hint {
    position: absolute;
    top: 100%;
    margin-top: 10px;
    white-space: nowrap;
    padding: 10px 16px;
    border: 1.5px solid var(--pen);
    border-radius: 14px;
    background: #fff;
    color: var(--pen);
    box-shadow: 2px 4px 0 rgb(27 24 56 / 0.25);
    font-family: var(--font-speech);
    font-weight: 700;
    font-size: 18px;
    z-index: 5;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  @media (max-width: 640px) {
    .hint {
      width: 100%;
      padding: 8px 10px;
      font-size: 16px;
      white-space: normal;
    }
  }
  .wiggle .blob {
    animation: wiggle 0.5s ease;
  }
  @keyframes here-hop {
    0%, 60%, 100% { transform: translateY(0); }
    30% { transform: translateY(-9px); }
  }
</style>
