<!--
  Lab 10: the reinforcement learning loop. The agent sends an action to the environment;
  the environment sends back a new state and a reward. A dot travels round the loop.
  Decorative.
-->
<script lang="ts">
  import type { VisualProps } from './index';

  let { tier, color }: VisualProps = $props();
  const uid = $props.id();
</script>

<svg class={['agent-loop', `tier-${tier}`]} viewBox="0 0 400 260" role="img" aria-label="The agent sends an action to the environment, which sends back a new state and a reward." style="--c: {color}">
  <defs>
    <marker id="{uid}-head" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" class="head" />
    </marker>
  </defs>
  <path id="{uid}-top" d="M120 92 C 160 40, 240 40, 280 92" class="arc" marker-end="url(#{uid}-head)" />
  <path id="{uid}-bottom" d="M280 172 C 240 224, 160 224, 120 172" class="arc" marker-end="url(#{uid}-head)" />
  <text x="200" y="44" class="lbl">action</text>
  <text x="200" y="232" class="lbl">new state + reward</text>

  <g transform="translate(30 92)">
    <rect width="100" height="80" rx="14" class="box" />
    <text x="50" y="40" class="emoji">🤖</text>
    <text x="50" y="68" class="name">Agent</text>
  </g>
  <g transform="translate(270 92)">
    <rect width="100" height="80" rx="14" class="box" />
    <text x="50" y="40" class="emoji">🗺️</text>
    <text x="50" y="68" class="name">Environment</text>
  </g>
  <g class="reward"><text x="200" y="208" class="coin">+1</text></g>
  <circle r="7" class="dot">
    <animateMotion dur="4s" repeatCount="indefinite" path="M120 92 C 160 40, 240 40, 280 92 L280 172 C 240 224, 160 224, 120 172 Z" />
  </circle>
</svg>

<style>
  .agent-loop {
    width: 100%;
    max-width: 400px;
    height: auto;
    overflow: visible;
  }
  .arc {
    fill: none;
    stroke: color-mix(in srgb, var(--c) 70%, var(--ink-soft));
    stroke-width: 5;
    stroke-linecap: round;
  }
  .head {
    fill: color-mix(in srgb, var(--c) 70%, var(--ink-soft));
  }
  .box {
    fill: var(--surface);
    stroke: var(--line);
    stroke-width: 3;
  }
  .emoji {
    font-family: var(--font-emoji);
    font-size: 30px;
    text-anchor: middle;
    dominant-baseline: middle;
  }
  .name {
    font-family: var(--font-heading);
    font-size: 13px;
    font-weight: 600;
    text-anchor: middle;
    fill: var(--ink);
  }
  .lbl {
    font-family: var(--font-mono);
    font-size: 13px;
    text-anchor: middle;
    fill: var(--ink-soft);
  }
  .coin {
    font-family: var(--font-mono);
    font-size: 15px;
    font-weight: 700;
    text-anchor: middle;
    fill: var(--mint);
  }
  .dot {
    fill: var(--sun);
    stroke: var(--surface);
    stroke-width: 2;
  }
  :global([data-motion='reduced']) .dot {
    display: none;
  }
</style>
