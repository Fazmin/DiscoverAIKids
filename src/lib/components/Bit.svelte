<!--
  Bit, the guide. A friendly robot drawn in code, honest about being a program:
  it never claims to feel. Moods: idle · talk · think · cheer · oops · wave.

  Lifelike touches: it breathes, blinks at irregular moments, glances around, its
  head follows its body a beat behind, and while narration plays its mouth moves
  with the real loudness of the voice (big Bits only; see `lipSync`).

  Hats and antennas are cosmetic items (content/cosmetics.yaml). When they aren't
  passed in, Bit wears whatever the current child picked in Bit's workshop; pass
  `null` for plain Bit.
-->
<script lang="ts">
  import { narration } from '$lib/narration.svelte';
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
    lipSync = undefined,
  }: {
    mood?: Mood | string | null;
    color?: string;
    size?: number;
    upgraded?: boolean;
    label?: string;
    hat?: string | null;
    antenna?: string | null;
    /** Move the mouth with narration. Defaults to on for Bits drawn 96 px or bigger. */
    lipSync?: boolean;
  } = $props();

  const uid = $props.id();
  const hatId = $derived(hat === undefined ? (session.profile?.avatar.hat ?? null) : hat);
  const antennaId = $derived(antenna === undefined ? (session.profile?.avatar.antenna ?? null) : antenna);
  const m = $derived((mood ?? 'idle') as Mood);
  const happyEyes = $derived(m === 'cheer' || m === 'wave');
  const speaking = $derived((lipSync ?? size >= 96) && !!narration.speakingId && m !== 'oops');
  // Mouth height follows the voice: closed is a gentle smile, open is a rounded "o".
  const mouthOpen = $derived(speaking ? Math.max(0.12, Math.min(1, narration.level)) : 0);
  // Each Bit blinks on its own rhythm, so a screen full of them never blinks in unison.
  const blinkDelay = `${((uid.charCodeAt(uid.length - 1) * 37) % 40) / 10}s`;
</script>

<svg
  class={[`bit mood-${m}`, { upgraded, speaking }]}
  viewBox="0 0 200 232"
  width={size}
  height={size * 1.16}
  role="img"
  aria-label={label}
  style="--bit: {color}; --blink-delay: {blinkDelay}"
>
  <defs>
    <linearGradient id="body-{uid}" x1="0.15" y1="0" x2="0.85" y2="1">
      <stop offset="0" style="stop-color: var(--bit-hi)" />
      <stop offset="0.55" style="stop-color: var(--bit)" />
      <stop offset="1" style="stop-color: var(--bit-deep)" />
    </linearGradient>
    <linearGradient id="limb-{uid}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" style="stop-color: var(--bit-deep)" />
      <stop offset="0.45" style="stop-color: var(--bit)" />
      <stop offset="1" style="stop-color: var(--bit-deep)" />
    </linearGradient>
    <radialGradient id="sheen-{uid}" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff" stop-opacity="0.75" />
      <stop offset="1" stop-color="#fff" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="screen-{uid}" cx="0.5" cy="0.35" r="0.75">
      <stop offset="0" stop-color="#2b3272" />
      <stop offset="0.7" stop-color="#151a3c" />
      <stop offset="1" stop-color="#0c0f26" />
    </radialGradient>
    <radialGradient id="eye-{uid}" cx="0.45" cy="0.4" r="0.6">
      <stop offset="0" stop-color="#f2feff" />
      <stop offset="0.45" stop-color="#8ef6ff" />
      <stop offset="1" stop-color="#26c4e6" />
    </radialGradient>
    <radialGradient id="cheek-{uid}" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff8fb0" stop-opacity="0.75" />
      <stop offset="1" stop-color="#ff8fb0" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="bulb-{uid}" cx="0.38" cy="0.35" r="0.65">
      <stop offset="0" stop-color="#fff6ec" />
      <stop offset="0.45" stop-color="#ffb69e" />
      <stop offset="1" stop-color="#ff6f4d" />
    </radialGradient>
    <radialGradient id="halo-{uid}" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff9a7a" stop-opacity="0.55" />
      <stop offset="1" stop-color="#ff9a7a" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="shadow-{uid}" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" class="shadow-core" />
      <stop offset="1" stop-color="#1e2245" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="heart-{uid}" cx="0.5" cy="0.45" r="0.55">
      <stop offset="0" stop-color="#fff4cf" />
      <stop offset="0.55" stop-color="#ffcf4d" />
      <stop offset="1" stop-color="#f5a300" />
    </radialGradient>
    <filter id="glow-{uid}" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="2.2" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <clipPath id="screen-clip-{uid}">
      <rect x="50" y="60" width="100" height="74" rx="32" />
    </clipPath>
  </defs>

  <ellipse class="shadow" cx="100" cy="225" rx="54" ry="8" fill="url(#shadow-{uid})" />

  <g class="float">
    <!-- antenna -->
    <g class="antenna-group">
      {#if antennaId === 'antenna-swirl'}
        <path d="M100 46 q-9 -4 0 -8 q9 -4 0 -8 q-9 -4 0 -8" class="stem" stroke-width="5" stroke-linecap="round" fill="none" />
        <circle class="halo" cx="100" cy="15" r="17" fill="url(#halo-{uid})" />
        <circle class="bulb" cx="100" cy="15" r="9" fill="url(#bulb-{uid})" />
      {:else}
        <line x1="100" y1="46" x2="100" y2="23" class="stem" stroke-width="6" stroke-linecap="round" />
        {#if antennaId === 'antenna-star'}
          <path class="bulb part" d="M100 1 l4.4 9 9.9 1.4 -7.2 7 1.7 9.8 -8.8 -4.6 -8.8 4.6 1.7 -9.8 -7.2 -7 9.9 -1.4z" fill="#FFC23D" />
        {:else if antennaId === 'antenna-heart'}
          <path class="bulb part" d="M100 28 C86 18 86 6 94 5 C97 4.5 99 6 100 8.5 C101 6 103 4.5 106 5 C114 6 114 18 100 28z" fill="#FF6B8B" />
        {:else if antennaId === 'antenna-bolt'}
          <path class="bulb part" d="M104 0 L90 17 H99 L95 30 L110 12 H101 Z" fill="#FFC23D" />
        {:else}
          <circle class="halo" cx="100" cy="17" r="19" fill="url(#halo-{uid})" />
          <circle class="bulb" cx="100" cy="17" r="10" fill="url(#bulb-{uid})" />
          <circle cx="96.5" cy="13.5" r="3" fill="#fff" opacity="0.85" />
        {/if}
      {/if}
    </g>

    <!-- arms (behind the body): shoulder joint, arm, hand -->
    <g class="arm arm-left">
      <rect x="37" y="160" width="18" height="40" rx="9" fill="url(#limb-{uid})" />
      <circle cx="46" cy="204" r="11" fill="url(#body-{uid})" />
      <ellipse cx="42" cy="199" rx="4" ry="2.6" fill="#fff" opacity="0.45" />
    </g>
    <g class="arm arm-right">
      <rect x="145" y="160" width="18" height="40" rx="9" fill="url(#limb-{uid})" />
      <circle cx="154" cy="204" r="11" fill="url(#body-{uid})" />
      <ellipse cx="150" cy="199" rx="4" ry="2.6" fill="#fff" opacity="0.45" />
    </g>

    <!-- body -->
    <g class="torso">
      <rect x="88" y="146" width="24" height="16" rx="6" class="neck" />
      <circle cx="46" cy="166" r="8" class="joint" />
      <circle cx="154" cy="166" r="8" class="joint" />
      <rect x="56" y="154" width="88" height="64" rx="28" fill="url(#body-{uid})" />
      <rect x="56" y="154" width="88" height="64" rx="28" class="rim" />
      <ellipse cx="80" cy="166" rx="20" ry="7" fill="url(#sheen-{uid})" transform="rotate(-14 80 166)" />
      <rect x="76" y="171" width="48" height="31" rx="12" class="panel" />
      <circle cx="100" cy="186.5" r="15" class="heart-halo" />
      <path class="heart" d="M100 194 C90 187 89.5 180.5 94.5 179 C97 178.3 99 179.6 100 181.6 C101 179.6 103 178.3 105.5 179 C110.5 180.5 110 187 100 194z" fill="url(#heart-{uid})" />
      {#if upgraded}
        <path d="M80 178 h8 l3 3 M120 178 h-8 l-3 3 M80 196 h8 l3 -3 M120 196 h-8 l-3 -3" class="circuit" filter="url(#glow-{uid})" />
      {/if}
    </g>

    <g class="head">
      <!-- ears with little status lights -->
      <rect x="20" y="80" width="20" height="44" rx="10" fill="url(#limb-{uid})" />
      <rect x="160" y="80" width="20" height="44" rx="10" fill="url(#limb-{uid})" />
      <circle cx="30" cy="102" r="4.2" class="ear-led" filter="url(#glow-{uid})" />
      <circle cx="170" cy="102" r="4.2" class="ear-led" filter="url(#glow-{uid})" />

      <!-- head shell -->
      <rect x="34" y="40" width="132" height="114" rx="48" fill="url(#body-{uid})" />
      <rect x="34" y="40" width="132" height="114" rx="48" class="rim" />
      <ellipse cx="76" cy="58" rx="36" ry="13" fill="url(#sheen-{uid})" transform="rotate(-10 76 58)" />
      <circle cx="56" cy="64" r="3.4" fill="#fff" opacity="0.8" />

      <!-- glass face screen -->
      <rect x="49" y="59" width="102" height="76" rx="33" class="bezel" />
      <rect x="50" y="60" width="100" height="74" rx="32" fill="url(#screen-{uid})" />
      <g clip-path="url(#screen-clip-{uid})">
        <path d="M62 60 L92 60 L70 134 L50 134 Z" class="glass" />
        <path d="M98 60 L106 60 L84 134 L76 134 Z" class="glass thin" />
      </g>
      <rect x="50.5" y="60.5" width="99" height="73" rx="31.5" class="screen-edge" />

      <!-- eyes -->
      <g class="face" filter="url(#glow-{uid})">
        {#if happyEyes}
          <path d="M69 99 Q80 83 91 99" class="feature-stroke" />
          <path d="M109 99 Q120 83 131 99" class="feature-stroke" />
        {:else if m === 'oops'}
          <circle cx="80" cy="94" r="9.5" fill="url(#eye-{uid})" />
          <circle cx="120" cy="94" r="9.5" fill="url(#eye-{uid})" />
          <circle cx="80" cy="94" r="3.6" class="pupil" />
          <circle cx="120" cy="94" r="3.6" class="pupil" />
        {:else}
          <g class={['eyes', { 'look-up': m === 'think' }]}>
            <g class="blink">
              <ellipse cx="80" cy="94" rx="9.5" ry="11.5" fill="url(#eye-{uid})" />
              <ellipse cx="120" cy="94" rx="9.5" ry="11.5" fill="url(#eye-{uid})" />
              <circle cx="83.5" cy="89" r="3.2" fill="#fff" />
              <circle cx="123.5" cy="89" r="3.2" fill="#fff" />
              <circle cx="77" cy="99" r="1.5" fill="#fff" opacity="0.8" />
              <circle cx="117" cy="99" r="1.5" fill="#fff" opacity="0.8" />
            </g>
          </g>
        {/if}

        <!-- mouth -->
        {#if speaking}
          <rect x={100 - 9 + mouthOpen * 2} y={116 - mouthOpen * 6} width={18 - mouthOpen * 4} height={4 + mouthOpen * 12} rx={2 + mouthOpen * 5} class="feature mouth-live" />
        {:else if m === 'talk'}
          <ellipse cx="100" cy="117" rx="9" ry="6" class="feature mouth-talk" />
        {:else if m === 'oops'}
          <ellipse cx="100" cy="119" rx="5.5" ry="5" class="feature-stroke thin" />
        {:else if m === 'think'}
          <path d="M90 118 Q95 114 100 118 T110 117" class="feature-stroke thin" />
        {:else if m === 'cheer'}
          <path d="M86 111 Q100 129 114 111 Z" class="feature" />
        {:else}
          <path d="M86 112 Q100 125 114 112" class="feature-stroke" />
        {/if}
      </g>

      <!-- cheeks -->
      <ellipse cx="63" cy="114" rx="10" ry="6.5" fill="url(#cheek-{uid})" />
      <ellipse cx="137" cy="114" rx="10" ry="6.5" fill="url(#cheek-{uid})" />

      {#if m === 'oops'}
        <path d="M157 56 q7 11 0 16 q-7 -5 0 -16z" class="drop" />
      {/if}

      <!-- hat (cosmetic) -->
      {#if hatId === 'hat-party'}
        <g class="part" transform="translate(66 50) rotate(-20)">
          <path d="M-22 6 L0 -52 L22 6 Z" fill="#FF7A59" />
          <path d="M-14 -16 L14 -16 M-8 -34 L8 -34" stroke="#FFC23D" stroke-width="6" stroke-linecap="round" />
          <path d="M-22 6 L0 -52 L-6 6 Z" fill="#fff" opacity="0.18" />
          <circle cx="0" cy="-54" r="8" fill="#FFC23D" />
        </g>
      {:else if hatId === 'hat-bow'}
        <g class="part" transform="translate(140 48) rotate(14)">
          <path d="M0 0 L-24 -14 Q-30 0 -24 14 Z M0 0 L24 -14 Q30 0 24 14 Z" fill="#FF6B8B" />
          <path d="M-4 -2 L-22 -11 Q-25 -4 -22 0 Z" fill="#fff" opacity="0.3" />
          <circle r="7" fill="#E0457B" />
        </g>
      {:else if hatId === 'hat-flower'}
        <g class="part" transform="translate(140 50)">
          {#each [0, 72, 144, 216, 288] as a}
            <ellipse cx="0" cy="-12" rx="8" ry="12" fill="#FFFFFF" stroke="#F2C94C" stroke-width="2" transform="rotate({a})" />
          {/each}
          <circle r="8" fill="#FFC23D" />
          <circle cx="-2.5" cy="-2.5" r="2.5" fill="#fff" opacity="0.6" />
        </g>
      {:else if hatId === 'hat-headphones'}
        <g class="part">
          <path d="M30 96 C30 20 170 20 170 96" fill="none" stroke="#2E3359" stroke-width="10" stroke-linecap="round" />
          <rect x="14" y="76" width="28" height="50" rx="13" fill="#2E3359" />
          <rect x="158" y="76" width="28" height="50" rx="13" fill="#2E3359" />
          <rect x="20" y="84" width="16" height="34" rx="8" fill="#FF7A59" />
          <rect x="164" y="84" width="16" height="34" rx="8" fill="#FF7A59" />
          <rect x="22" y="88" width="5" height="14" rx="2.5" fill="#fff" opacity="0.35" />
          <rect x="166" y="88" width="5" height="14" rx="2.5" fill="#fff" opacity="0.35" />
        </g>
      {:else if hatId === 'hat-cap'}
        <g class="part">
          <path d="M46 60 Q48 20 100 20 Q152 20 154 60 Z" fill="#3FB8E8" />
          <path d="M60 50 Q66 28 98 25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.35" />
          <path d="M138 56 Q172 50 186 62 Q164 70 140 64 Z" fill="#2A8FC0" />
          <circle cx="100" cy="21" r="6" fill="#2A8FC0" />
        </g>
      {:else if hatId === 'hat-crown'}
        <g class="part" transform="translate(70 46) rotate(-16)">
          <path d="M-26 6 L-26 -22 L-13 -8 L0 -30 L13 -8 L26 -22 L26 6 Z" fill="#FFC23D" stroke="#E5A000" stroke-width="3" stroke-linejoin="round" />
          <path d="M-22 2 L-22 -14 L-13 -4 Z" fill="#fff" opacity="0.35" />
          <circle cx="0" cy="-4" r="4.5" fill="#FF6B8B" />
          <circle cx="-15" cy="-1" r="3.5" fill="#3FB8E8" />
          <circle cx="15" cy="-1" r="3.5" fill="#2BB673" />
        </g>
      {:else if hatId === 'hat-wizard'}
        <g class="part" transform="translate(132 50) rotate(18)">
          <path d="M-30 6 Q0 -4 30 6 L6 -66 Q2 -72 -2 -64 Z" fill="#6F52D9" />
          <path d="M-24 4 Q-12 -1 -6 0 L0 -58 Z" fill="#fff" opacity="0.15" />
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
    {#if m === 'cheer'}
      <g class="sparkles">
        <path d="M24 46 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z" />
        <path d="M178 58 l2.4 6.4 6.4 2.4 -6.4 2.4 -2.4 6.4 -2.4 -6.4 -6.4 -2.4 6.4 -2.4z" />
        <path d="M168 18 l1.8 4.8 4.8 1.8 -4.8 1.8 -1.8 4.8 -1.8 -4.8 -4.8 -1.8 4.8 -1.8z" />
      </g>
    {/if}
  </g>
</svg>

<style>
  .bit {
    --bit-hi: color-mix(in srgb, var(--bit) 55%, white);
    --bit-deep: color-mix(in srgb, var(--bit) 72%, #1e2245);
    --glow: #8ef6ff;
    overflow: visible;
    flex: none;
  }
  .upgraded {
    --bit-hi: color-mix(in srgb, var(--bit) 45%, #e8f6ff);
  }

  /* materials */
  .stem {
    stroke: var(--bit-deep);
  }
  .neck,
  .joint {
    fill: var(--bit-deep);
  }
  .rim {
    fill: none;
    stroke: color-mix(in srgb, var(--bit-deep) 60%, transparent);
    stroke-width: 1.5;
  }
  .bezel {
    fill: color-mix(in srgb, var(--bit-deep) 75%, #0c0f26);
  }
  .glass {
    fill: #fff;
    opacity: 0.07;
  }
  .glass.thin {
    opacity: 0.05;
  }
  .screen-edge {
    fill: none;
    stroke: var(--glow);
    stroke-width: 1.2;
    opacity: 0.22;
  }
  .panel {
    fill: color-mix(in srgb, var(--bit-deep) 70%, #0c0f26);
    stroke: color-mix(in srgb, var(--bit-hi) 50%, transparent);
    stroke-width: 1.2;
  }
  .heart-halo {
    fill: #ffcf4d;
    opacity: 0.22;
  }
  .feature {
    fill: var(--glow);
  }
  .feature-stroke {
    fill: none;
    stroke: var(--glow);
    stroke-width: 6;
    stroke-linecap: round;
  }
  .feature-stroke.thin {
    stroke-width: 4.5;
  }
  .pupil {
    fill: #12163a;
  }
  .ear-led {
    fill: var(--glow);
  }
  .circuit {
    fill: none;
    stroke: var(--glow);
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.9;
  }
  .drop {
    fill: #a8e3ff;
  }
  .shadow-core {
    stop-color: #1e2245;
    stop-opacity: 0.22;
  }
  :global([data-theme='dark']) .shadow-core {
    stop-color: #000;
    stop-opacity: 0.5;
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
  .sparkles path {
    fill: #ffc23d;
    transform-box: fill-box;
    transform-origin: center;
    animation: twinkle 1.1s ease-in-out infinite;
  }
  .sparkles path:nth-child(2) {
    animation-delay: 0.35s;
  }
  .sparkles path:nth-child(3) {
    animation-delay: 0.7s;
  }
  .part {
    filter: drop-shadow(0 2px 1.5px rgb(30 34 69 / 0.25));
  }

  /* life: float, breathe, follow-through, blinks and glances */
  .float {
    animation: bob 3.6s ease-in-out infinite;
  }
  .shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: shadow 3.6s ease-in-out infinite;
  }
  .torso {
    transform-box: view-box;
    transform-origin: 100px 218px;
    animation: breathe 3.6s ease-in-out infinite;
  }
  .head {
    transform-box: view-box;
    transform-origin: 100px 152px;
    transition: transform 0.45s var(--ease-spring);
    animation: sway 7.2s ease-in-out infinite;
  }
  .antenna-group {
    transform-box: view-box;
    transform-origin: 100px 46px;
    animation: antenna 3.6s ease-in-out infinite;
  }
  .halo {
    transform-box: fill-box;
    transform-origin: center;
    animation: glow 2.4s ease-in-out infinite;
  }
  .heart {
    transform-box: fill-box;
    transform-origin: center;
    animation: heartbeat 3.6s ease-in-out infinite;
  }
  .ear-led {
    animation: glow 2.8s ease-in-out infinite;
  }
  .eyes {
    transform-box: view-box;
    transition: transform 0.4s var(--ease-out);
    animation: glance 11s ease-in-out infinite;
    animation-delay: var(--blink-delay);
  }
  .blink {
    transform-box: fill-box;
    transform-origin: center;
    animation: blink 5.3s infinite;
    animation-delay: var(--blink-delay);
  }
  .eyes.look-up {
    transform: translate(6px, -6px);
    animation: none;
  }
  .arm {
    transform-box: view-box;
    transition: transform 0.45s var(--ease-spring);
  }
  .arm-left {
    transform-origin: 46px 166px;
    animation: arm-idle-l 3.6s ease-in-out infinite;
  }
  .arm-right {
    transform-origin: 154px 166px;
    animation: arm-idle-r 3.6s ease-in-out infinite;
  }

  /* moods */
  .mood-talk .mouth-talk {
    transform-box: fill-box;
    transform-origin: center;
    animation: talk 0.32s ease-in-out infinite alternate;
  }
  .speaking .head {
    animation: nod 1.6s ease-in-out infinite;
  }
  .mood-cheer .float {
    animation: hop 0.95s var(--ease-out) infinite;
  }
  .mood-cheer .torso {
    animation: squash 0.95s var(--ease-out) infinite;
  }
  .mood-cheer .arm-left {
    transform: rotate(150deg);
    animation: cheer-l 0.95s ease-in-out infinite;
  }
  .mood-cheer .arm-right {
    transform: rotate(-150deg);
    animation: cheer-r 0.95s ease-in-out infinite;
  }
  .mood-wave .arm-right {
    animation: wave 1.1s ease-in-out infinite;
  }
  .mood-oops .head {
    animation: none;
    transform: rotate(-7deg);
  }
  .mood-think .head {
    animation: none;
    transform: rotate(5deg);
  }

  @keyframes bob {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-5px); }
  }
  @keyframes shadow {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(0.9); opacity: 0.75; }
  }
  @keyframes breathe {
    0%, 100% { transform: scale(1, 1); }
    50% { transform: scale(1.012, 1.025); }
  }
  @keyframes sway {
    0%, 100% { transform: rotate(0deg); }
    25% { transform: rotate(-1.6deg); }
    75% { transform: rotate(1.4deg); }
  }
  @keyframes nod {
    0%, 100% { transform: rotate(0deg) translateY(0); }
    30% { transform: rotate(-1.2deg) translateY(1px); }
    65% { transform: rotate(1deg) translateY(-0.5px); }
  }
  @keyframes antenna {
    0%, 100% { transform: rotate(0deg); }
    30% { transform: rotate(3deg); }
    70% { transform: rotate(-2deg); }
  }
  @keyframes heartbeat {
    0%, 100% { transform: scale(1); }
    12% { transform: scale(1.12); }
    24% { transform: scale(1); }
    36% { transform: scale(1.08); }
    48% { transform: scale(1); }
  }
  @keyframes blink {
    0%, 92%, 100% { transform: scaleY(1); }
    94% { transform: scaleY(0.08); }
    96% { transform: scaleY(1); }
    97.5% { transform: scaleY(0.12); }
    99% { transform: scaleY(1); }
  }
  @keyframes glance {
    0%, 30%, 100% { transform: translate(0, 0); }
    35%, 48% { transform: translate(-4px, 1px); }
    53%, 66% { transform: translate(4px, -1px); }
    71%, 95% { transform: translate(0, 0); }
  }
  @keyframes arm-idle-l {
    0%, 100% { transform: rotate(0deg); }
    50% { transform: rotate(4deg); }
  }
  @keyframes arm-idle-r {
    0%, 100% { transform: rotate(0deg); }
    50% { transform: rotate(-4deg); }
  }
  @keyframes hop {
    0%, 100% { transform: translateY(0); }
    45% { transform: translateY(-16px); }
    70% { transform: translateY(0); }
  }
  @keyframes squash {
    0%, 100% { transform: scale(1, 1); }
    15% { transform: scale(1.05, 0.95); }
    45% { transform: scale(0.97, 1.04); }
    72% { transform: scale(1.04, 0.96); }
  }
  @keyframes cheer-l {
    0%, 100% { transform: rotate(150deg); }
    45% { transform: rotate(165deg); }
  }
  @keyframes cheer-r {
    0%, 100% { transform: rotate(-150deg); }
    45% { transform: rotate(-165deg); }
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
    50% { opacity: 0.6; }
  }
  @keyframes twinkle {
    0%, 100% { transform: scale(0.6); opacity: 0.4; }
    50% { transform: scale(1.15); opacity: 1; }
  }
  @keyframes blink-dot {
    0%, 100% { opacity: 0.35; }
    50% { opacity: 1; }
  }
</style>
