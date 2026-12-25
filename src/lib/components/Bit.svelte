<!--
  Bit, the guide. A friendly robot drawn in code, honest about being a program:
  it never claims to feel. Moods: idle · talk · think · cheer · oops · wave.

  Drawn like a comic hero: ink outlines, flat colour with one cel shadow, halftone dots
  and a little cape. Small Bits leave out the dots and other fine marks.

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
  const detailed = $derived(size >= 90);
  // The cape is red, or yellow when Bit itself is a warm colour, so it always stands out.
  const cape = $derived.by(() => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    return r > 200 && b < 190 && r - g > 50 ? ['#ffd02e', '#d99400'] : ['#ff4b4b', '#b01f40'];
  });
  const blinkDelay = `${((uid.charCodeAt(uid.length - 1) * 37) % 40) / 10}s`;
</script>

<svg
  class={[`bit mood-${m}`, { upgraded, speaking }]}
  viewBox="0 0 200 232"
  width={size}
  height={size * 1.16}
  role={label ? 'img' : undefined}
  aria-label={label || undefined}
  aria-hidden={label ? undefined : true}
  style="--bit: {color}; --blink-delay: {blinkDelay}; --cape: {cape[0]}; --cape-deep: {cape[1]}"
>
  <defs>
    <pattern id="tone-{uid}" width="6.4" height="6.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <circle cx="3.2" cy="3.2" r="1.75" class="tone" />
    </pattern>
    <clipPath id="head-{uid}"><rect x="34" y="40" width="132" height="114" rx="48" /></clipPath>
    <clipPath id="body-{uid}"><rect x="56" y="154" width="88" height="64" rx="28" /></clipPath>
    <clipPath id="screen-{uid}"><rect x="50" y="60" width="100" height="74" rx="32" /></clipPath>
  </defs>

  <ellipse class="shadow" cx="100" cy="225" rx="58" ry="6" />

  <g class="float">
    <g class="cape">
      <path d="M66 156C46 170 30 194 20 220Q38 211 52 221Q70 210 84 221H118Q134 210 148 221Q162 211 180 220C170 194 154 170 134 156Z" class="cape-cloth ink" />
      {#if detailed}<path d="M48 187Q40 200 36 212M152 187Q160 200 164 212" class="cape-fold" />{/if}
    </g>

    <!-- antenna -->
    <g class="antenna-group">
      {#if antennaId === 'antenna-swirl'}
        <path d="M100 46 q-10 -4 0 -9 q10 -4 0 -9 q-9 -3 0 -7" class="line" stroke-width="8.2" />
        <path d="M100 46 q-10 -4 0 -9 q10 -4 0 -9 q-9 -3 0 -7" class="stem" stroke-width="3.5" />
        <circle class="bulb ink" cx="100" cy="14" r="9.5" fill="#ff7a3d" />
      {:else}
        <path d="M100 46V26" class="line" stroke-width="9" />
        <path d="M100 46V26" class="stem" stroke-width="4" />
        {#if antennaId === 'antenna-star'}
          <path class="bulb ink" d="M100 1 l4.4 9 9.9 1.4 -7.2 7 1.7 9.8 -8.8 -4.6 -8.8 4.6 1.7 -9.8 -7.2 -7 9.9 -1.4z" fill="#ffd02e" />
        {:else if antennaId === 'antenna-heart'}
          <path class="bulb ink" d="M100 28 C86 18 86 6 94 5 C97 4.5 99 6 100 8.5 C101 6 103 4.5 106 5 C114 6 114 18 100 28z" fill="#ff4b7b" />
        {:else if antennaId === 'antenna-bolt'}
          <path class="bulb ink" d="M104 0 L90 17 H99 L95 30 L110 12 H101 Z" fill="#ffd02e" />
        {:else}
          <circle class="bulb ink" cx="100" cy="16" r="11" fill="#ff7a3d" />
          <path d="M94 14q1 -5 6 -5" class="gloss" stroke-width="3" />
        {/if}
      {/if}
    </g>

    <!-- arms (behind the body): arm, hand -->
    <g class="arm arm-left">
      <rect x="37" y="160" width="19" height="38" rx="9.5" class="deep ink" />
      <circle cx="46" cy="203" r="12.5" class="light ink" />
    </g>
    <g class="arm arm-right">
      <rect x="144" y="160" width="19" height="38" rx="9.5" class="deep ink" />
      <circle cx="154" cy="203" r="12.5" class="light ink" />
    </g>

    <!-- body, with a heart badge like a hero's emblem -->
    <g class="torso">
      <rect x="56" y="154" width="88" height="64" rx="28" class="base" />
      <g clip-path="url(#body-{uid})">
        <path d="M150 150V222H60Q136 214 132 150Z" class="deep" />
        {#if detailed}<rect x="100" y="180" width="50" height="40" fill="url(#tone-{uid})" />{/if}
      </g>
      <rect x="56" y="154" width="88" height="64" rx="28" class="line" stroke-width="4" />
      {#if upgraded}
        <path d="M66 179 h9 l4 4 M134 179 h-9 l-4 4 M66 197 h9 l4 -4 M134 197 h-9 l-4 -4" class="circuit" />
      {/if}
      <circle cx="100" cy="188" r="16.5" fill="#ffd02e" class="ink" />
      <path class="heart" d="M100 198C88 190 88 181 94 180Q98 179.5 100 183.5Q102 179.5 106 180C112 181 112 190 100 198Z" />
    </g>

    <g class="head">
      <!-- ears with little status lights -->
      <rect x="19" y="80" width="24" height="44" rx="11" class="deep ink" />
      <rect x="157" y="80" width="24" height="44" rx="11" class="deep ink" />
      <circle cx="29" cy="102" r="4.5" class="ear-led" />
      <circle cx="171" cy="102" r="4.5" class="ear-led" />

      <!-- head shell: flat colour, one shadow, dots, gloss, outline -->
      <rect x="34" y="40" width="132" height="114" rx="48" class="top" />
      <g clip-path="url(#head-{uid})">
        <path d="M170 30V160H40Q152 158 150 60Q149 44 140 34Z" class="deep" />
        {#if detailed}<path d="M170 84V160H60Q150 150 170 84Z" fill="url(#tone-{uid})" />{/if}
      </g>
      <rect x="34" y="40" width="132" height="114" rx="48" class="line" stroke-width="4.6" />
      <path d="M47 76Q51 57 70 51" class="gloss" stroke-width="7" />
      <circle cx="83" cy="49.5" r="3.5" fill="#fff" />

      <!-- face screen -->
      <rect x="50" y="60" width="100" height="74" rx="32" class="screen ink" />
      <g clip-path="url(#screen-{uid})" class="glass">
        <path d="M66 58H94L70 136H42Z" />
        <path d="M102 58H110L86 136H78Z" />
      </g>

      <!-- eyes -->
      <g class="face">
        {#if happyEyes}
          <path d="M69 99 Q80 81 91 99" class="feature-stroke" />
          <path d="M109 99 Q120 81 131 99" class="feature-stroke" />
        {:else if m === 'oops'}
          <circle cx="80" cy="94" r="10.5" class="feature" />
          <circle cx="120" cy="94" r="10.5" class="feature" />
          <circle cx="80" cy="94" r="3.8" class="pupil" />
          <circle cx="120" cy="94" r="3.8" class="pupil" />
          <path d="M70 78 L86 74 M130 78 L114 74" class="feature-stroke thin" />
        {:else}
          <g class={['eyes', { 'look-up': m === 'think' }]}>
            <g class="blink">
              <ellipse cx="80" cy="94" rx="10" ry="12.5" class="feature" />
              <ellipse cx="120" cy="94" rx="10" ry="12.5" class="feature" />
              <circle cx="83.8" cy="88.5" r="4" fill="#fff" />
              <circle cx="123.8" cy="88.5" r="4" fill="#fff" />
              <circle cx="76.5" cy="99.5" r="1.9" fill="#fff" />
              <circle cx="116.5" cy="99.5" r="1.9" fill="#fff" />
            </g>
          </g>
        {/if}

        <!-- mouth -->
        {#if speaking}
          <rect x={100 - 10 + mouthOpen * 2} y={116 - mouthOpen * 6} width={20 - mouthOpen * 4} height={4 + mouthOpen * 13} rx={2 + mouthOpen * 5} class="mouth mouth-live" />
          {#if mouthOpen > 0.45}<ellipse cx="100" cy={117 + mouthOpen * 5} rx={4 + mouthOpen} ry={1.4 + mouthOpen * 1.4} class="tongue" />{/if}
        {:else if m === 'talk'}
          <g class="mouth-talk">
            <ellipse cx="100" cy="117" rx="10" ry="7.5" class="mouth" />
            <ellipse cx="100" cy="120.6" rx="5.5" ry="2.6" class="tongue" />
          </g>
        {:else if m === 'oops'}
          <path d="M88 119 q4 -6 8 0 t8 0 t8 0" class="feature-stroke thin" />
        {:else if m === 'think'}
          <path d="M90 119 Q99 113 110 117" class="feature-stroke thin" />
        {:else if happyEyes}
          <path d="M85 110H115Q113 127 100 127Q87 127 85 110Z" class="mouth" />
          <path d="M92 123Q100 116 108 123Q104 126 100 126Q96 126 92 123Z" class="tongue" />
        {:else}
          <path d="M87 113 Q100 125 113 113" class="feature-stroke" stroke-width="6" />
        {/if}
      </g>

      <!-- cheeks: pen hatching, or a plain blush on small Bits -->
      {#if detailed}
        <path d="M60 117l3 -6M66 118l3 -6M131 118l3 -6M137 117l3 -6" class="hatch" />
      {:else}
        <ellipse cx="64" cy="115" rx="6" ry="4" class="blush" />
        <ellipse cx="136" cy="115" rx="6" ry="4" class="blush" />
      {/if}

      {#if m === 'oops'}
        <path d="M172 44 q10 15 0 22 q-10 -7 0 -22z" class="drop ink" />
      {/if}

      <!-- hat (cosmetic) -->
      {#if hatId === 'hat-party'}
        <g class="part" transform="translate(66 50) rotate(-20)">
          <path d="M-23 6 L0 -52 L23 6 Z" fill="#ff7a3d" />
          <path d="M-17 -9 L15 -14 L11 -24 L-12 -20 Z M-8 -31 L7 -34 L3 -44 L-3 -44 Z" fill="#ffd02e" stroke-width="2.5" />
          <path d="M-23 6 L0 -52 L23 6 Z" fill="none" />
          <circle cx="0" cy="-54" r="8" fill="#35b9f2" />
        </g>
      {:else if hatId === 'hat-bow'}
        <g class="part" transform="translate(140 48) rotate(14)">
          <path d="M0 0 L-25 -15 Q-32 0 -25 15 Z M0 0 L25 -15 Q32 0 25 15 Z" fill="#ff4b7b" />
          <path d="M-9 -2 L-19 -6 M9 -2 L19 -6" class="gloss" stroke-width="3" />
          <circle r="7.5" fill="#c21f5a" />
        </g>
      {:else if hatId === 'hat-flower'}
        <g class="part" transform="translate(140 50)">
          {#each [0, 72, 144, 216, 288] as a}
            <ellipse cx="0" cy="-13" rx="8.5" ry="12" fill="#fff" transform="rotate({a})" />
          {/each}
          <circle r="8.5" fill="#ffd02e" />
        </g>
      {:else if hatId === 'hat-headphones'}
        <g class="part">
          <path d="M30 96 C30 18 170 18 170 96" class="line" stroke-width="13.5" />
          <path d="M30 96 C30 18 170 18 170 96" fill="none" stroke="#5d5987" stroke-width="8" />
          <rect x="13" y="75" width="29" height="52" rx="13" fill="#3a3563" />
          <rect x="158" y="75" width="29" height="52" rx="13" fill="#3a3563" />
          <rect x="20" y="85" width="15" height="32" rx="7.5" fill="#ff7a3d" stroke-width="3" />
          <rect x="165" y="85" width="15" height="32" rx="7.5" fill="#ff7a3d" stroke-width="3" />
        </g>
      {:else if hatId === 'hat-cap'}
        <g class="part">
          <path d="M46 60 Q48 20 100 20 Q152 20 154 60 Z" fill="#35b9f2" />
          <path d="M100 20 Q116 34 118 60" fill="none" stroke-width="3" />
          <path d="M60 48 Q66 33 86 28" class="gloss" stroke-width="5" />
          <path d="M136 56 Q172 48 190 62 Q166 72 138 65 Z" fill="#1f6fd0" />
          <circle cx="100" cy="20" r="6.5" fill="#1f6fd0" />
        </g>
      {:else if hatId === 'hat-crown'}
        <g class="part" transform="translate(70 46) rotate(-16)">
          <path d="M-27 7 L-28 -23 L-13 -8 L0 -32 L13 -8 L28 -23 L27 7 Z" fill="#ffd02e" />
          <path d="M-20 -1 L-20 -10" class="gloss" stroke-width="4" />
          <circle cx="0" cy="-3" r="5" fill="#ff4b4b" stroke-width="2.5" />
          <circle cx="-15" cy="0" r="3.6" fill="#35b9f2" stroke-width="2.5" />
          <circle cx="15" cy="0" r="3.6" fill="#2ecc7a" stroke-width="2.5" />
        </g>
      {:else if hatId === 'hat-wizard'}
        <g class="part" transform="translate(132 50) rotate(18)">
          <path d="M-30 6 Q0 -4 30 6 L6 -66 Q2 -72 -2 -64 Z" fill="#7a5cf0" />
          <path d="M-34 8 Q0 -7 34 8 Q0 19 -34 8 Z" fill="#4b2f9e" />
          <path d="M-6 -24 l2.4 6 6 1 -4.6 3.8 1.2 6 -5 -3.4 -5 3.4 1.2 -6 -4.6 -3.8 6 -1z" fill="#ffd02e" stroke-width="2" />
          <circle cx="8" cy="-42" r="3.5" fill="#ffd02e" stroke-width="2" />
        </g>
      {/if}
    </g>

    {#if m === 'wave' && detailed}
      <path d="M187 126q8 2 11 9M206 154q1 8 -4 13" class="line action" stroke-width="3" />
    {/if}
    {#if m === 'think'}
      <g class="dots">
        <circle cx="170" cy="42" r="5" />
        <circle cx="184" cy="26" r="7.5" />
        <circle cx="200" cy="4" r="10" />
      </g>
    {/if}
    {#if m === 'cheer'}
      <g class="sparkles">
        <path d="M20 40 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" />
        <path d="M184 50 l3.2 8 8 3.2 -8 3.2 -3.2 8 -3.2 -8 -8 -3.2 8 -3.2z" />
        <path d="M168 8 l2.6 6.6 6.6 2.6 -6.6 2.6 -2.6 6.6 -2.6 -6.6 -6.6 -2.6 6.6 -2.6z" />
      </g>
    {/if}
  </g>
</svg>

<style>
  .bit {
    --pen: #1b1838;
    --bit-hi: color-mix(in srgb, var(--bit) 88%, white);
    --bit-light: color-mix(in srgb, var(--bit) 62%, white);
    --bit-deep: color-mix(in srgb, var(--bit) 78%, var(--pen));
    --glow: #7df3ff;
    overflow: visible;
    flex: none;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* inks */
  .ink {
    stroke: var(--pen);
    stroke-width: 3.6;
  }
  .line {
    fill: none;
    stroke: var(--pen);
  }
  .base {
    fill: var(--bit);
  }
  .top {
    fill: var(--bit-hi);
  }
  .light {
    fill: var(--bit-light);
  }
  .deep {
    fill: var(--bit-deep);
  }
  .tone {
    fill: var(--pen);
    opacity: 0.26;
  }
  .gloss {
    fill: none;
    stroke: #fff;
  }
  .stem {
    fill: none;
    stroke: #a9a4cc;
  }
  .shadow {
    fill: rgb(27 24 56 / 0.24);
  }
  :global([data-theme='dark']) .shadow {
    fill: rgb(0 0 0 / 0.5);
  }
  .cape-cloth {
    fill: var(--cape);
  }
  .cape-fold {
    fill: none;
    stroke: var(--cape-deep);
    stroke-width: 4;
  }
  .screen {
    fill: #231d52;
  }
  .glass {
    fill: #fff;
    opacity: 0.1;
  }
  .feature {
    fill: var(--glow);
  }
  .feature-stroke {
    fill: none;
    stroke: var(--glow);
    stroke-width: 7.5;
  }
  .feature-stroke.thin {
    stroke-width: 5;
  }
  .pupil {
    fill: #1b1838;
  }
  .mouth {
    fill: #fff;
    stroke: var(--glow);
    stroke-width: 3;
  }
  .tongue {
    fill: #ff6fb5;
  }
  .hatch {
    fill: none;
    stroke: #ff6fb5;
    stroke-width: 3.5;
  }
  .blush {
    fill: #ff6fb5;
    opacity: 0.85;
  }
  .heart {
    fill: #ff4b4b;
    stroke: var(--pen);
    stroke-width: 2.5;
  }
  .ear-led {
    fill: #ffd02e;
  }
  .circuit {
    fill: none;
    stroke: var(--glow);
    stroke-width: 3;
  }
  .drop {
    fill: #a5e3ff;
    stroke-width: 3;
  }
  .part {
    stroke: var(--pen);
    stroke-width: 3.2;
  }
  .dots circle {
    fill: #fff;
    stroke: var(--pen);
    stroke-width: 3;
    animation: blink-dot 1.4s ease-in-out infinite;
  }
  .dots circle:nth-child(2) {
    animation-delay: 0.2s;
  }
  .dots circle:nth-child(3) {
    animation-delay: 0.4s;
  }
  .sparkles path {
    fill: #ffd02e;
    stroke: var(--pen);
    stroke-width: 2.6;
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

  /* life: float, breathe, follow-through, blinks and glances */
  .float {
    animation: bob 3.6s ease-in-out infinite;
  }
  .shadow {
    transform-box: fill-box;
    transform-origin: center;
    animation: shadow 3.6s ease-in-out infinite;
  }
  .cape {
    transform-box: view-box;
    transform-origin: 100px 158px;
    animation: cape 3.6s ease-in-out infinite;
  }
  .action {
    animation: glow 1.1s ease-in-out infinite;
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
    transform: rotate(128deg);
    animation: cheer-l 0.95s ease-in-out infinite;
  }
  .mood-cheer .arm-right {
    transform: rotate(-128deg);
    animation: cheer-r 0.95s ease-in-out infinite;
  }
  .mood-wave .arm-right {
    transform: rotate(-120deg);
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
  @keyframes cape {
    0%, 100% { transform: skewX(0deg) scaleX(1); }
    50% { transform: skewX(1.5deg) scaleX(1.05); }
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
    0%, 100% { transform: rotate(122deg); }
    45% { transform: rotate(140deg); }
  }
  @keyframes cheer-r {
    0%, 100% { transform: rotate(-122deg); }
    45% { transform: rotate(-140deg); }
  }
  @keyframes talk {
    from { transform: scaleY(0.35); }
    to { transform: scaleY(1); }
  }
  @keyframes wave {
    0%, 100% { transform: rotate(-132deg); }
    50% { transform: rotate(-108deg); }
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
