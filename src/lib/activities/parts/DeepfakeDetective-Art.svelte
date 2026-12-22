<!--
  The pictures on DeepfakeDetective's media cards, drawn in code (no real photos, no
  real people). They are "photos", so their colours stay the same in light and dark.
  art: hail · leopard · voice · astro-cat · mayor · flood
-->
<script lang="ts">
  import Inked from '$lib/components/Inked.svelte';
  import { rng } from '$lib/sims/random';
  import type { ArtId } from '$lib/sims/provenance';

  let { art, label }: { art: ArtId; label: string } = $props();
  const uid = $props.id();

  const r = rng(29);
  const hail = Array.from({ length: 46 }, () => ({ x: 8 + r() * 304, y: 128 + r() * 66, s: 3 + r() * 6 }));
  const falling = Array.from({ length: 22 }, () => ({ x: r() * 320, y: r() * 110, s: 2 + r() * 4 }));
  const stars = Array.from({ length: 40 }, () => ({ x: r() * 320, y: r() * 130, s: 0.6 + r() * 1.6 }));
  const wave = Array.from({ length: 34 }, (_, i) => 6 + Math.abs(Math.sin(i * 0.9) * 22 + Math.sin(i * 2.3) * 10) + r() * 6);
  const spots = Array.from({ length: 16 }, () => ({ x: 128 + r() * 84, y: 104 + r() * 28, s: 2.5 + r() * 2.5 }));
</script>

<svg viewBox="0 0 320 200" role="img" aria-label={label} class="df-art">
  <defs>
    <clipPath id="{uid}-clip"><rect width="320" height="200" rx="10" /></clipPath>
    <filter id="{uid}-blur" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4 1.5" /></filter>
    <linearGradient id="{uid}-studio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3d7a" /><stop offset="1" stop-color="#0d1f45" /></linearGradient>
    <linearGradient id="{uid}-storm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5263" /><stop offset="1" stop-color="#8b93a3" /></linearGradient>
  </defs>
  <g clip-path="url(#{uid}-clip)">
    {#if art === 'hail'}
      <rect width="320" height="120" fill="url(#{uid}-storm)" />
      <rect y="112" width="320" height="88" fill="#6d6f73" />
      <rect y="150" width="320" height="4" fill="#d9d9d9" opacity="0.6" />
      {#each falling as h}<circle cx={h.x} cy={h.y} r={h.s} fill="#f4f7fb" opacity="0.85" />{/each}
      <g transform="translate(36 96)">
        <Inked line={1.3}>
          <rect x="0" y="22" width="120" height="34" rx="10" fill="#c0392b" />
          <path d="M18 24 L34 4 H86 L104 24 Z" fill="#a93226" />
          <path d="M26 23 L38 8 H58 V23 Z M62 23 V8 H82 L95 23 Z" fill="#cfe3f3" />
          <path class="fine" d="M70 10 L76 18 L72 22 M76 18 L84 15" stroke="#ffffff" stroke-width="1.5" fill="none" />
          <circle cx="26" cy="58" r="11" fill="#222" /><circle cx="96" cy="58" r="11" fill="#222" />
        </Inked>
      </g>
      <g transform="translate(188 102)">
        <Inked line={1.3}>
          <rect x="0" y="18" width="104" height="30" rx="9" fill="#2e86c1" />
          <path d="M14 20 L28 2 H74 L90 20 Z" fill="#2874a6" />
          <path d="M22 19 L32 6 H50 V19 Z M54 19 V6 H72 L82 19 Z" fill="#d6eaf8" />
          <circle cx="22" cy="50" r="10" fill="#222" /><circle cx="84" cy="50" r="10" fill="#222" />
        </Inked>
      </g>
      {#each hail as h}<circle cx={h.x} cy={h.y} r={h.s} fill="#ffffff" stroke="#c9d3df" stroke-width="1" />{/each}
    {:else if art === 'leopard'}
      <rect width="320" height="200" fill="#dfe8ef" />
      <path d="M0 120 Q90 80 170 112 T320 96 V200 H0 Z" fill="#f7fafc" />
      <Inked line={1.3}>
        <ellipse cx="60" cy="150" rx="34" ry="14" fill="#8e9aa6" />
      </Inked>
      <Inked line={1.3}>
        <ellipse cx="270" cy="160" rx="40" ry="16" fill="#7d8995" />
      </Inked>
      <path d="M210 118 C240 112 262 122 276 108" stroke="#b9b2a6" stroke-width="10" stroke-linecap="round" fill="none" filter="url(#{uid}-blur)" />
      <Inked line={1.3}>
        <path d="M140 138 v22 M156 140 v22 M186 140 v22 M204 136 v22" stroke="#cfc8bb" stroke-width="9" style="--w: 9px" stroke-linecap="round" />
        <ellipse cx="170" cy="120" rx="50" ry="22" fill="#cfc8bb" />
        <circle cx="116" cy="104" r="17" fill="#d6cfc2" />
        <path d="M104 90 l4 -9 l6 7 Z M122 88 l6 -8 l3 9 Z" fill="#cfc8bb" />
        <circle cx="110" cy="102" r="2" fill="#3a3a3a" /><circle cx="121" cy="102" r="2" fill="#3a3a3a" />
      </Inked>
      {#each spots as s}<circle cx={s.x} cy={s.y} r={s.s} fill="none" stroke="#5f5a52" stroke-width="1.6" />{/each}
      <rect y="178" width="320" height="22" fill="#000000" opacity="0.55" />
      <text x="10" y="193" class="cam">CAM 03 · TRAIL CAMERA</text>
      <text x="310" y="193" text-anchor="end" class="cam">05:42 · −8 °C</text>
    {:else if art === 'voice'}
      <rect width="320" height="200" fill="#e9edf5" />
      <Inked line={1.3}>
        <rect x="70" y="14" width="180" height="172" rx="18" fill="#1f2433" />
      </Inked>
      <text x="160" y="40" text-anchor="middle" class="ui-title">Unknown number</text>
      <text x="160" y="56" text-anchor="middle" class="ui-sub">Voice message · just now</text>
      <rect x="84" y="72" width="152" height="58" rx="14" fill="#2f3650" />
      <circle cx="104" cy="101" r="12" fill="#5b8def" />
      <path d="M100 94 L111 101 L100 108 Z" fill="#ffffff" />
      {#each wave as h, i}<rect x={124 + i * 3.1} y={101 - h / 2.4} width="1.9" height={h / 1.2} rx="1" fill="#9fb3d9" />{/each}
      <text x="226" y="124" text-anchor="end" class="ui-sub">0:14</text>
      <rect x="84" y="142" width="152" height="30" rx="10" fill="#2a3045" />
      <text x="160" y="161" text-anchor="middle" class="ui-sub">Reply · Call back</text>
    {:else if art === 'astro-cat'}
      <rect width="320" height="200" fill="#0b1030" />
      {#each stars as s}<circle cx={s.x} cy={s.y} r={s.s} fill="#ffffff" opacity="0.85" />{/each}
      <Inked line={1.3}>
        <circle cx="270" cy="40" r="18" fill="#3f7fd9" /><path class="fine" d="M258 34 q8 -6 14 2 q6 8 12 2" stroke="#5fbf6a" stroke-width="5" fill="none" />
      </Inked>
      <Inked line={1.3}>
        <ellipse cx="160" cy="210" rx="220" ry="62" fill="#9a9aa6" />
      </Inked>
      <ellipse cx="70" cy="176" rx="18" ry="5" fill="#80808c" /><ellipse cx="250" cy="186" rx="24" ry="6" fill="#80808c" />
      <Inked line={1.3}>
        <rect x="132" y="104" width="56" height="56" rx="18" fill="#f2f4f8" />
        <rect x="146" y="118" width="28" height="16" rx="4" fill="#d4dae6" />
        <circle cx="160" cy="84" r="30" fill="#f0a24a" />
        <path d="M136 70 l-2 -22 l18 12 Z M184 70 l2 -22 l-18 12 Z" fill="#f0a24a" />
        <circle cx="149" cy="82" r="4.5" fill="#1d2a3a" /><circle cx="171" cy="82" r="4.5" fill="#1d2a3a" />
        <path class="fine" d="M156 93 l4 3 l4 -3" stroke="#1d2a3a" stroke-width="2" fill="none" />
      </Inked>
      <circle cx="160" cy="82" r="42" fill="#bfe3ff" opacity="0.22" stroke="#ffffff" stroke-width="3" />
      <path d="M132 62 a34 34 0 0 1 22 -14" stroke="#ffffff" stroke-width="4" fill="none" opacity="0.7" />
    {:else if art === 'mayor'}
      <rect width="320" height="200" fill="url(#{uid}-studio)" />
      <rect x="20" y="24" width="90" height="60" rx="4" fill="#2b5aa8" opacity="0.6" />
      <rect x="214" y="24" width="90" height="60" rx="4" fill="#2b5aa8" opacity="0.6" />
      <Inked line={1.3}>
        <path d="M122 102 q38 -22 76 0 v60 h-76 Z" fill="#2c3e50" />
        <path d="M152 100 l8 14 l8 -14" fill="#ecf0f1" /><path d="M158 104 h4 v24 h-4 Z" fill="#c0392b" />
        <circle cx="160" cy="76" r="22" fill="#b07a55" />
        <path d="M138 70 q22 -24 44 0 q-4 -20 -22 -20 q-18 0 -22 20" fill="#3b2a20" />
        <path d="M110 128 h100 l-10 52 h-80 Z" fill="#7a5230" />
        <path d="M160 128 v-16" stroke="#222" stroke-width="3" style="--w: 3px" /><circle cx="160" cy="110" r="4" fill="#222" />
      </Inked>
      <rect x="0" y="146" width="88" height="20" fill="#c0392b" />
      <text x="8" y="160" class="tv-tag">BREAKING</text>
      <rect x="0" y="166" width="320" height="22" fill="#ffffff" opacity="0.94" />
      <text x="8" y="181" class="tv-line">Mayor: all schools closed for a month</text>
      <rect x="0" y="190" width="320" height="10" fill="#000000" opacity="0.6" />
      <rect x="0" y="193" width="64" height="4" fill="#e74c3c" />
    {:else if art === 'flood'}
      <rect width="320" height="200" fill="#9fb0bf" />
      <Inked line={1.3}>
        <rect x="10" y="30" width="70" height="90" fill="#8a6f5a" /><rect x="90" y="50" width="60" height="70" fill="#a3826b" />
        <rect x="200" y="20" width="110" height="100" fill="#7f8c8d" />
      </Inked>
      {#each [0, 1, 2] as k}<rect x={22 + k * 20} y="44" width="10" height="14" fill="#d5dde4" /><rect x={214 + k * 32} y="36" width="16" height="18" fill="#d5dde4" />{/each}
      <rect y="104" width="320" height="96" fill="#5d7f93" />
      {#each [0, 1, 2, 3, 4, 5] as k}<path d="M{k * 60 - 10} {124 + (k % 3) * 22} q15 -6 30 0 t30 0" stroke="#8fb3c7" stroke-width="2" fill="none" />{/each}
      <Inked line={1.3}>
        <rect x="160" y="70" width="5" height="56" fill="#4a4a4a" />
        <rect x="140" y="62" width="46" height="18" rx="3" fill="#2e7d32" />
      </Inked>
      <text x="163" y="75" text-anchor="middle" class="sign">MILL RD</text>
      <Inked line={1.3}>
        <path d="M220 112 q30 -18 70 0 Z" fill="#c0392b" />
      </Inked>
      <rect x="0" y="104" width="320" height="6" fill="#ffffff" opacity="0.2" />
    {/if}
  </g>
</svg>

<style>
  .df-art {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--radius-sm);
  }
  .cam {
    font-family: var(--font-mono);
    font-size: 10px;
    fill: #ffffff;
  }
  .ui-title {
    font-family: var(--font-body);
    font-size: 13px;
    font-weight: 700;
    fill: #ffffff;
  }
  .ui-sub {
    font-family: var(--font-body);
    font-size: 10px;
    fill: #b8c2d8;
  }
  .tv-tag {
    font-family: var(--font-heading);
    font-size: 11px;
    font-weight: 700;
    fill: #ffffff;
  }
  .tv-line {
    font-family: var(--font-heading);
    font-size: 12px;
    font-weight: 600;
    fill: #111111;
  }
  .sign {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    fill: #ffffff;
  }
</style>
