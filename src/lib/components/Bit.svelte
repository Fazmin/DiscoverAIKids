<!--
  Bit, the guide. A friendly robot drawn in code, honest about being a program:
  it never claims to feel. Moods: idle · talk · think · cheer · oops · wave.
-->
<script lang="ts">
  type Mood = 'idle' | 'talk' | 'think' | 'cheer' | 'oops' | 'wave';
  let {
    mood = 'idle',
    color = '#5B5BD6',
    size = 160,
    upgraded = false,
    label = 'Bit the robot',
  }: { mood?: Mood | string | null; color?: string; size?: number; upgraded?: boolean; label?: string } = $props();

  const uid = $props.id();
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
    <line x1="100" y1="46" x2="100" y2="22" class="deep-stroke" stroke-width="6" stroke-linecap="round" />
    <circle class="antenna" cx="100" cy="17" r="10" fill="url(#glow-{uid})" />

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
