<!--
  The opening: the app's name, lettered like a comic cover, for a couple of seconds.
  It is silent on purpose, and the first screen (with Bit's first words) waits for it.
  A tap or any key skips it.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

  let { ondone }: { ondone: () => void } = $props();

  const SHOW_MS = 2300;
  /** The letters are never drawn in a stand-in font; if ours is slow, carry on without it. */
  const FONT_WAIT_MS = 500;

  let lettered = $state(false);
  let finished = false;
  const fadeOut = { duration: document.documentElement.dataset.motion === 'reduced' ? 0 : 320 };

  function done() {
    if (finished) return;
    finished = true;
    ondone();
  }

  onMount(() => {
    let timer: ReturnType<typeof setTimeout>;
    const start = () => {
      if (lettered) return;
      lettered = true;
      clearTimeout(timer);
      timer = setTimeout(done, SHOW_MS);
    };
    timer = setTimeout(start, FONT_WAIT_MS);
    document.fonts.load("150px 'Lilita One'").then(start, start);
    return () => clearTimeout(timer);
  });
</script>

<svelte:window onkeydown={done} onpointerdown={done} />

<div class="intro" out:fade={fadeOut}>
  {#if lettered}
    <svg viewBox="0 0 720 380" role="img" aria-label="Discover AI Kids">
      <defs>
        <pattern id="intro-sun" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="6" cy="6" r="3.1" fill="#ff7a3d" /></pattern>
        <pattern id="intro-sky" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="6" cy="6" r="3.1" fill="#1787d6" /></pattern>
        <linearGradient id="intro-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.3" stop-color="#000" /><stop offset="0.95" stop-color="#fff" /></linearGradient>
        <mask id="intro-top" maskUnits="userSpaceOnUse" x="0" y="40" width="720" height="130"><rect y="40" width="720" height="130" fill="url(#intro-fade)" /></mask>
        <mask id="intro-low" maskUnits="userSpaceOnUse" x="0" y="215" width="720" height="130"><rect y="215" width="720" height="130" fill="url(#intro-fade)" /></mask>
      </defs>
      <g transform="rotate(-3 360 110)">
        <g class="part discover">
          <text x="360" y="150" text-anchor="middle" class="cast">Discover</text>
          <text x="360" y="150" text-anchor="middle" class="face sun">Discover</text>
          <text x="360" y="150" text-anchor="middle" fill="url(#intro-sun)" mask="url(#intro-top)">Discover</text>
        </g>
      </g>
      <g transform="translate(215 268) rotate(-6) scale(1.36)">
        <g class="part ai">
          <path d="M-84 6L-100 -22L-68 -22L-70 -50L-40 -38L-22 -60L-4 -40L26 -56L30 -32L64 -38L56 -12L92 -2L64 14L78 42L44 36L34 60L10 44L-14 62L-28 42L-60 54L-60 32L-92 34Z" class="burst-cast" />
          <path d="M-84 6L-100 -22L-68 -22L-70 -50L-40 -38L-22 -60L-4 -40L26 -56L30 -32L64 -38L56 -12L92 -2L64 14L78 42L44 36L34 60L10 44L-14 62L-28 42L-60 54L-60 32L-92 34Z" class="burst" />
          <text x="-4" y="27" text-anchor="middle" class="ai-word">AI</text>
        </g>
      </g>
      <g transform="rotate(3 490 280)">
        <g class="part kids">
          <text x="490" y="326" text-anchor="middle" class="cast">Kids</text>
          <text x="490" y="326" text-anchor="middle" class="face sky">Kids</text>
          <text x="490" y="326" text-anchor="middle" fill="url(#intro-sky)" mask="url(#intro-low)">Kids</text>
        </g>
      </g>
    </svg>
  {/if}
</div>

<style>
  .intro {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: grid;
    place-items: center;
    background: var(--bg);
  }
  svg {
    width: min(720px, 78vw, 130vh);
    height: auto;
    overflow: visible;
  }
  text {
    font: 150px 'Lilita One', system-ui, sans-serif;
    letter-spacing: 0.01em;
  }
  .cast {
    fill: #1b1838;
    stroke: #1b1838;
    stroke-width: 15;
    stroke-linejoin: round;
    transform: translate(5px, 8px);
  }
  .face {
    stroke: #1b1838;
    stroke-width: 15;
    stroke-linejoin: round;
    paint-order: stroke;
  }
  .sun {
    fill: #ffd93b;
  }
  .sky {
    fill: #4fc3f7;
  }
  .burst {
    fill: #ff4b4b;
    stroke: #1b1838;
    stroke-width: 4.5;
    stroke-linejoin: round;
  }
  .burst-cast {
    fill: #1b1838;
    transform: translate(4px, 5px);
  }
  .ai-word {
    font-size: 80px;
    fill: #fff;
    stroke: #1b1838;
    stroke-width: 9;
    stroke-linejoin: round;
    paint-order: stroke;
  }
  /* The words land one after another, in reading order. */
  .part {
    transform-box: fill-box;
    transform-origin: center;
    animation: land 480ms var(--ease-spring) both;
  }
  .ai {
    animation-delay: 260ms;
  }
  .kids {
    animation-delay: 480ms;
  }
  @keyframes land {
    from {
      opacity: 0;
      transform: scale(0.6) translateY(18px);
    }
    45% {
      opacity: 1;
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  :global([data-motion='reduced']) .part {
    animation: none;
  }
</style>
