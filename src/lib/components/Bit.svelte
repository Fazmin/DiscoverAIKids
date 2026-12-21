<!--
  Bit, the guide. A friendly robot drawn in code, honest about being a program:
  it never claims to feel. Moods: idle · talk · think · cheer · oops · wave.
  Hats and antennas are cosmetic items (content/cosmetics.yaml). When they aren't
  passed in, Bit wears whatever the current child picked in Bit's workshop; pass
  `null` for plain Bit.
-->
<script lang="ts">
  import { session } from '$lib/state/session.svelte';

  type Mood = 'idle' | 'talk' | 'think' | 'cheer' | 'oops' | 'wave';
  let {
    mood = 'idle',
    color = '#5B5BD6',
    size = 160,
    upgraded = false,
    label = 'Bit the robot',
    hat = undefined,
    antenna = undefined,
  }: {
    mood?: Mood | string | null;
    color?: string;
    size?: number;
    upgraded?: boolean;
    label?: string;
    hat?: string | null;
    antenna?: string | null;
  } = $props();

  const uid = $props.id();
  const hatId = $derived(hat === undefined ? (session.profile?.avatar.hat ?? null) : hat);
  const antennaId = $derived(antenna === undefined ? (session.profile?.avatar.antenna ?? null) : antenna);
  const m = $derived((mood ?? 'idle') as Mood);
  const happyEyes = $derived(m === 'cheer' || m === 'wave');
</script>

<svg
  class={[`bit mood-${m}`, { upgraded }]}
  viewBox="0 0 200 232"
  width={size}
  height={size * 1.16}
  role="img"
  aria-label={label}
  style="--bit: {color}"
>
  <defs>
    <linearGradient id="body-{uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style="stop-color: var(--bit-light)" />
      <stop offset="1" style="stop-color: var(--bit)" />
    </linearGradient>
    <radialGradient id="glow-{uid}">
      <stop offset="0" stop-color="#ffd7c9" />
      <stop offset="1" stop-color="#ff7a59" />
    </radialGradient>
  </defs>

  <ellipse class="shadow" cx="100" cy="226" rx="48" ry="6" />

  <g class="float">
    <!-- antenna -->
    {#if antennaId === 'antenna-swirl'}
      <path d="M100 46 q-9 -4 0 -8 q9 -4 0 -8 q-9 -4 0 -8" class="deep-stroke" stroke-width="5" stroke-linecap="round" fill="none" />
      <circle class="antenna" cx="100" cy="15" r="9" fill="url(#glow-{uid})" />
    {:else}
      <line x1="100" y1="46" x2="100" y2="22" class="deep-stroke" stroke-width="6" stroke-linecap="round" />
      {#if antennaId === 'antenna-star'}
        <path class="antenna part" d="M100 1 l4.4 9 9.9 1.4 -7.2 7 1.7 9.8 -8.8 -4.6 -8.8 4.6 1.7 -9.8 -7.2 -7 9.9 -1.4z" fill="#FFC23D" />
      {:else if antennaId === 'antenna-heart'}
        <path class="antenna part" d="M100 28 C86 18 86 6 94 5 C97 4.5 99 6 100 8.5 C101 6 103 4.5 106 5 C114 6 114 18 100 28z" fill="#FF6B8B" />
      {:else if antennaId === 'antenna-bolt'}
        <path class="antenna part" d="M104 0 L90 17 H99 L95 30 L110 12 H101 Z" fill="#FFC23D" />
      {:else}
        <circle class="antenna" cx="100" cy="17" r="10" fill="url(#glow-{uid})" />
      {/if}
    {/if}

    <!-- arms (behind the body) -->
    <g class="arm arm-left"><rect x="37" y="160" width="18" height="44" rx="9" class="deep" /></g>
    <g class="arm arm-right"><rect x="145" y="160" width="18" height="44" rx="9" class="deep" /></g>

    <!-- body -->
    <rect x="88" y="148" width="24" height="14" rx="5" class="deep" />
    <rect x="58" y="156" width="84" height="60" rx="26" fill="url(#body-{uid})" />
    <circle class="heart" cx="100" cy="186" r="11" />
    {#if upgraded}
      <path d="M78 176 h10 M112 176 h10 M78 196 h10 M112 196 h10" class="circuit" />
    {/if}

    <g class="head">
      <!-- ears -->
      <rect x="22" y="82" width="18" height="40" rx="9" class="deep" />
      <rect x="160" y="82" width="18" height="40" rx="9" class="deep" />
      <!-- head + face screen -->
      <rect x="34" y="42" width="132" height="112" rx="46" fill="url(#body-{uid})" />
      <path d="M58 58 Q74 50 98 50" class="shine" />
      <rect x="50" y="60" width="100" height="74" rx="32" class="screen" />

      <!-- eyes -->
      {#if happyEyes}
        <path d="M70 98 Q80 84 90 98" class="feature-stroke" />
        <path d="M110 98 Q120 84 130 98" class="feature-stroke" />
      {:else if m === 'oops'}
        <circle cx="80" cy="94" r="7" class="feature" />
        <circle cx="120" cy="94" r="7" class="feature" />
      {:else}
        <g class={['eyes', { 'look-up': m === 'think' }]}>
          <ellipse cx="80" cy="94" rx="9" ry="11" class="feature" />
          <ellipse cx="120" cy="94" rx="9" ry="11" class="feature" />
          <circle cx="83" cy="90" r="3" class="sparkle" />
          <circle cx="123" cy="90" r="3" class="sparkle" />
        </g>
      {/if}

      <!-- mouth -->
      {#if m === 'talk'}
        <ellipse cx="100" cy="117" rx="10" ry="6" class="feature mouth-talk" />
      {:else if m === 'oops'}
        <ellipse cx="100" cy="118" rx="6" ry="5" class="feature-stroke thin" />
      {:else if m === 'think'}
        <path d="M90 117 Q100 113 110 117" class="feature-stroke thin" />
      {:else}
        <path d="M86 112 Q100 126 114 112" class="feature-stroke" />
      {/if}

      <!-- cheeks -->
      <circle cx="64" cy="114" r="6" class="cheek" />
      <circle cx="136" cy="114" r="6" class="cheek" />

      {#if m === 'oops'}
        <path d="M156 58 q6 10 0 14 q-6 -4 0 -14z" class="drop" />
      {/if}

      <!-- hat (cosmetic) -->
      {#if hatId === 'hat-party'}
        <g class="part" transform="translate(66 50) rotate(-20)">
          <path d="M-22 6 L0 -52 L22 6 Z" fill="#FF7A59" />
          <path d="M-14 -16 L14 -16 M-8 -34 L8 -34" stroke="#FFC23D" stroke-width="6" stroke-linecap="round" />
          <circle cx="0" cy="-54" r="8" fill="#FFC23D" />
        </g>
      {:else if hatId === 'hat-bow'}
        <g class="part" transform="translate(140 48) rotate(14)">
          <path d="M0 0 L-24 -14 Q-30 0 -24 14 Z M0 0 L24 -14 Q30 0 24 14 Z" fill="#FF6B8B" />
          <circle r="7" fill="#E0457B" />
        </g>
      {:else if hatId === 'hat-flower'}
        <g class="part" transform="translate(140 50)">
          {#each [0, 72, 144, 216, 288] as a}
            <ellipse cx="0" cy="-12" rx="8" ry="12" fill="#FFFFFF" stroke="#F2C94C" stroke-width="2" transform="rotate({a})" />
          {/each}
          <circle r="8" fill="#FFC23D" />
        </g>
      {:else if hatId === 'hat-headphones'}
        <g class="part">
          <path d="M30 96 C30 20 170 20 170 96" fill="none" stroke="#2E3359" stroke-width="10" stroke-linecap="round" />
          <rect x="14" y="76" width="28" height="50" rx="13" fill="#2E3359" />
          <rect x="158" y="76" width="28" height="50" rx="13" fill="#2E3359" />
          <rect x="20" y="84" width="16" height="34" rx="8" fill="#FF7A59" />
          <rect x="164" y="84" width="16" height="34" rx="8" fill="#FF7A59" />
        </g>
      {:else if hatId === 'hat-cap'}
        <g class="part">
          <path d="M46 60 Q48 20 100 20 Q152 20 154 60 Z" fill="#3FB8E8" />
          <path d="M138 56 Q172 50 186 62 Q164 70 140 64 Z" fill="#2A8FC0" />
          <circle cx="100" cy="21" r="6" fill="#2A8FC0" />
        </g>
      {:else if hatId === 'hat-crown'}
        <g class="part" transform="translate(70 46) rotate(-16)">
          <path d="M-26 6 L-26 -22 L-13 -8 L0 -30 L13 -8 L26 -22 L26 6 Z" fill="#FFC23D" stroke="#E5A000" stroke-width="3" stroke-linejoin="round" />
          <circle cx="0" cy="-4" r="4.5" fill="#FF6B8B" />
          <circle cx="-15" cy="-1" r="3.5" fill="#3FB8E8" />
          <circle cx="15" cy="-1" r="3.5" fill="#2BB673" />
        </g>
      {:else if hatId === 'hat-wizard'}
        <g class="part" transform="translate(132 50) rotate(18)">
          <path d="M-30 6 Q0 -4 30 6 L6 -66 Q2 -72 -2 -64 Z" fill="#6F52D9" />
          <path d="M-34 8 Q0 -6 34 8 Q0 18 -34 8 Z" fill="#5440B0" />
          <path d="M-6 -22 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1z" fill="#FFC23D" />
          <circle cx="8" cy="-42" r="3" fill="#FFC23D" />
        </g>
      {/if}
    </g>

    {#if m === 'think'}
      <g class="dots">
        <circle cx="168" cy="40" r="5" />
        <circle cx="182" cy="26" r="7" />
        <circle cx="194" cy="8" r="5" />
      </g>
    {/if}
  </g>
</svg>

<style>
  .bit {
    --bit-light: color-mix(in srgb, var(--bit) 70%, white);
    --bit-deep: color-mix(in srgb, var(--bit) 70%, #1e2245);
    overflow: visible;
    flex: none;
  }
  .deep {
    fill: var(--bit-deep);
  }
  .deep-stroke {
    stroke: var(--bit-deep);
  }
  .shadow {
    fill: rgb(30 34 69 / 0.12);
  }
  :global([data-theme='dark']) .shadow {
    fill: rgb(0 0 0 / 0.35);
  }
  .screen {
    fill: #1e2245;
  }
  .feature {
    fill: #7cf3ff;
  }
  .feature-stroke {
    fill: none;
    stroke: #7cf3ff;
    stroke-width: 6;
    stroke-linecap: round;
  }
  .feature-stroke.thin {
    stroke-width: 4.5;
  }
  .sparkle {
    fill: white;
    opacity: 0.85;
  }
  .cheek {
    fill: #ff8fa6;
    opacity: 0.5;
  }
  .shine {
    fill: none;
    stroke: white;
    stroke-width: 6;
    stroke-linecap: round;
    opacity: 0.35;
  }
  .heart {
    fill: #ffc23d;
    animation: glow 2.4s ease-in-out infinite;
  }
  .circuit {
    stroke: #7cf3ff;
    stroke-width: 3;
    stroke-linecap: round;
    opacity: 0.8;
  }
  .drop {
    fill: #9ddcff;
  }
  .dots circle {
    fill: color-mix(in srgb, var(--bit) 40%, white);
    animation: blink-dot 1.4s ease-in-out infinite;
  }
  .dots circle:nth-child(2) {
    animation-delay: 0.2s;
  }
  .dots circle:nth-child(3) {
    animation-delay: 0.4s;
  }

  .float {
    animation: bob 3.2s ease-in-out infinite;
  }
  .eyes {
    transform-box: fill-box;
    transform-origin: center;
    animation: blink 4.6s infinite;
    transition: transform 0.4s var(--ease-out);
  }
  .eyes.look-up {
    transform: translate(6px, -6px);
    animation: none;
  }
  .antenna {
    transform-box: fill-box;
    transform-origin: center;
    animation: glow 2s ease-in-out infinite;
  }
  .arm {
    transform-box: view-box;
    transition: transform 0.45s var(--ease-spring);
  }
  .arm-left {
    transform-origin: 46px 166px;
  }
  .arm-right {
    transform-origin: 154px 166px;
  }
  .head {
    transform-box: view-box;
    transform-origin: 100px 150px;
    transition: transform 0.4s var(--ease-spring);
  }

  .mood-talk .mouth-talk {
    transform-box: fill-box;
    transform-origin: center;
    animation: talk 0.32s ease-in-out infinite alternate;
  }
  .mood-cheer .float {
    animation: hop 0.9s var(--ease-out) infinite;
  }
  .mood-cheer .arm-left {
    transform: rotate(150deg);
  }
  .mood-cheer .arm-right {
    transform: rotate(-150deg);
  }
  .mood-wave .arm-right {
    animation: wave 1.1s ease-in-out infinite;
  }
  .mood-oops .head {
    transform: rotate(-7deg);
  }
  .mood-think .head {
    transform: rotate(4deg);
  }

  @keyframes bob {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-6px); }
  }
  @keyframes hop {
    0%, 100% { transform: translateY(0); }
    40% { transform: translateY(-16px); }
  }
  @keyframes blink {
    0%, 94%, 100% { transform: scaleY(1); }
    97% { transform: scaleY(0.1); }
  }
  @keyframes talk {
    from { transform: scaleY(0.35); }
    to { transform: scaleY(1); }
  }
  @keyframes wave {
    0%, 100% { transform: rotate(-150deg); }
    50% { transform: rotate(-115deg); }
  }
  @keyframes glow {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.65; }
  }
  @keyframes blink-dot {
    0%, 100% { opacity: 0.35; }
    50% { opacity: 1; }
  }
</style>
