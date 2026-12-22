<!--
  The robot loop: sense → think → act, round and round. A glow moves from step to
  step to show the loop never stops. Decorative.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const uid = $props.id();

  const STEPS = [
    { emoji: '👀', label: 'Sense', x: 200, y: 52 },
    { emoji: '💻', label: 'Think', x: 318, y: 196 },
    { emoji: '⚙️', label: 'Act', x: 82, y: 196 },
  ];
</script>

<div class="robot-loop tier-{tier}" style="--loop: {color}" role="img" aria-label="A loop: sense, then think, then act, then sense again.">
  <svg viewBox="0 0 400 260" width="400" height="260" aria-hidden="true">
    <defs>
      <marker id="loop-head-{uid}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" class="head" />
      </marker>
    </defs>
    <path class="ring" d="M238 70 Q 320 90 312 150" marker-end="url(#loop-head-{uid})" />
    <path class="ring" d="M270 214 Q 200 246 130 214" marker-end="url(#loop-head-{uid})" />
    <path class="ring" d="M88 150 Q 80 90 162 70" marker-end="url(#loop-head-{uid})" />
  </svg>
  {#each STEPS as s, i}
    <div class="node" style="left: {s.x}px; top: {s.y}px; animation-delay: {i * 1}s">
      <span class="emoji">{s.emoji}</span>
      <span class="label">{s.label}</span>
    </div>
  {/each}
</div>

<style>
  .robot-loop {
    position: relative;
    width: 400px;
    height: 260px;
    max-width: 100%;
  }
  svg {
    position: absolute;
    inset: 0;
  }
  .ring {
    fill: none;
    stroke: color-mix(in srgb, var(--loop) 70%, var(--ink-soft));
    stroke-width: 6;
    stroke-linecap: round;
  }
  .head {
    fill: color-mix(in srgb, var(--loop) 70%, var(--ink-soft));
  }
  .node {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 104px;
    height: 88px;
    margin: -44px 0 0 -52px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    animation: glow 3s ease-in-out infinite;
  }
  .emoji {
    font-size: 34px;
  }
  .label {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    color: var(--ink);
  }
  @keyframes glow {
    0%,
    40%,
    100% {
      border-color: var(--line);
      transform: none;
    }
    10%,
    30% {
      border-color: var(--loop);
      transform: scale(1.08);
    }
  }
</style>
