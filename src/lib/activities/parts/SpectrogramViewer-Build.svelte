<!--
  Spectrogram Viewer, build mode (Lab 7): a formant voice builder, the way early
  text-to-speech worked. A buzzing "voice" (a pitch plus its harmonics) is shaped by
  two formants, F1 and F2. Set them with sliders or by clicking the vowel chart, hear
  the result, and see its spectrum. Done when every target vowel has been built.
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { RATE, VOWELS, formantGain, isVowel, nearestVowel, vowel, type VowelKey } from '$lib/sims/soundlab';
  import { sfx } from '$lib/sound';
  import { playSamples, soundsOn } from './synthAudio';

  type Props = { tier: number; avatarColor: string; targets: VowelKey[]; oncomplete: (m: Record<string, number>) => void };
  let { tier, avatarColor, targets, oncomplete }: Props = $props();

  const F1 = { lo: 200, hi: 1000 };
  const F2 = { lo: 600, hi: 2800 };
  const CW = 340;
  const CH = 250;

  let f1 = $state(500);
  let f2 = $state(1500);
  let f0 = $state(120);
  let step = $state(0);
  let built = $state<VowelKey[]>([]);
  let plays = 0;
  let done = false;
  const sound = soundsOn();

  // svelte-ignore state_referenced_locally
  let message = $state({ mood: 'talk', text: `Build the vowel ${VOWELS[targets[0]].name} (${VOWELS[targets[0]].example}). Drag the sliders or click the chart.` });

  const target = $derived(targets[Math.min(step, targets.length - 1)]);
  const near = $derived(nearestVowel(f1, f2));
  const cx = (v: number) => ((v - F2.lo) / (F2.hi - F2.lo)) * CW;
  const cy = (v: number) => ((v - F1.lo) / (F1.hi - F1.lo)) * CH;

  const bars = $derived.by(() => {
    const out: { f: number; a: number }[] = [];
    for (let h = 1; h * f0 <= 4000; h++) out.push({ f: h * f0, a: formantGain(h * f0, f1, f2) / Math.sqrt(h) });
    return out;
  });
  const env = $derived(
    Array.from({ length: 81 }, (_, i) => {
      const f = (i / 80) * 4000;
      return `${i ? 'L' : 'M'}${((f / 4000) * 330).toFixed(1)} ${(78 - Math.min(1.1, formantGain(f, f1, f2)) * 64).toFixed(1)}`;
    }).join(' '),
  );

  function check() {
    if (done || built.includes(target) || !isVowel(target, f1, f2)) return;
    built = [...built, target];
    if (built.length === targets.length) {
      done = true;
      sfx.fanfare();
      message = { mood: 'cheer', text: `That's ${VOWELS[target].name}! You built every vowel from two numbers. Modern voices are made by neural networks trained on hours of real speech instead.` };
      oncomplete({ built: built.length, plays });
    } else {
      sfx.chime();
      message = { mood: 'cheer', text: `Yes, that's ${VOWELS[target].name}: F1 ${Math.round(f1)} Hz, F2 ${Math.round(f2)} Hz.` };
    }
  }

  function next() {
    step += 1;
    sfx.pop();
    message = { mood: 'talk', text: `Now build ${VOWELS[target].name} (${VOWELS[target].example}).` };
  }

  function chart(e: MouseEvent) {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    f2 = Math.round(F2.lo + ((e.clientX - r.left) / r.width) * (F2.hi - F2.lo));
    f1 = Math.round(F1.lo + ((e.clientY - r.top) / r.height) * (F1.hi - F1.lo));
    moved();
  }

  function moved() {
    if (!built.includes(target) && !isVowel(target, f1, f2))
      message = { mood: 'think', text: `Closest vowel now: ${VOWELS[near.key].name}. Target: ${VOWELS[target].name}, F1 ≈ ${VOWELS[target].f1} Hz, F2 ≈ ${VOWELS[target].f2} Hz.` };
    check();
  }

  function play() {
    if (!sound) return;
    plays += 1;
    sfx.pop();
    playSamples(vowel(f1, f2, f0, 0.7), RATE, 0.5);
  }
</script>

<div class="build tier-{tier}">
  <section class="card chart-card">
    <p class="eyebrow">Vowel chart · click to set both formants</p>
    <div class="chart-wrap">
      <span class="yl">F1 (Hz) ↓</span>
      <!-- The F1 and F2 sliders are the keyboard way to set the same two numbers. -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
      <svg viewBox="-4 -4 {CW + 8} {CH + 8}" class="chart" role="img" aria-label="Vowel chart with F2 across and F1 down" onclick={chart}>
        <rect x="0" y="0" width={CW} height={CH} rx="6" class="bg" />
        {#each [1000, 1500, 2000, 2500] as t (t)}
          <line x1={cx(t)} x2={cx(t)} y1="0" y2={CH} class="grid" />
          <text x={cx(t)} y={CH - 4} class="tl">{t}</text>
        {/each}
        {#each [400, 600, 800] as t (t)}
          <line x1="0" x2={CW} y1={cy(t)} y2={cy(t)} class="grid" />
          <text x="4" y={cy(t) - 3} class="tl start">{t}</text>
        {/each}
        {#each Object.entries(VOWELS) as [k, v] (k)}
          <circle cx={cx(v.f2)} cy={cy(v.f1)} r="26" class={['zone', { tgt: k === target, ok: built.includes(k as VowelKey) }]} />
          <text x={cx(v.f2)} y={cy(v.f1) + (v.f1 < 400 ? 42 : -32)} class="zl">{built.includes(k as VowelKey) ? '✓ ' : ''}{v.name}</text>
        {/each}
        <circle cx={cx(f2)} cy={cy(f1)} r="8" class="you" />
      </svg>
    </div>
    <p class="xl">F2 (Hz) →</p>
  </section>

  <section class="side">
    <div class="card spec">
      <p class="eyebrow">Spectrum of your voice · harmonics every {Math.round(f0)} Hz</p>
      <svg viewBox="0 0 330 88" role="img" aria-label="Harmonics of the voice, shaped by formants at {Math.round(f1)} and {Math.round(f2)} hertz">
        {#each bars as b (b.f)}
          <line x1={(b.f / 4000) * 330} x2={(b.f / 4000) * 330} y1="78" y2={78 - Math.min(1.1, b.a) * 64} class="bar" />
        {/each}
        <path d={env} class="env" />
        <line x1={(f1 / 4000) * 330} x2={(f1 / 4000) * 330} y1="4" y2="78" class="fline" />
        <line x1={(f2 / 4000) * 330} x2={(f2 / 4000) * 330} y1="4" y2="78" class="fline" />
        {#each [0, 1000, 2000, 3000, 4000] as t (t)}
          <text x={(t / 4000) * 330} y="87" class={['tl', { start: t === 0, end: t === 4000 }]}>{t}{t === 4000 ? ' Hz' : ''}</text>
        {/each}
      </svg>
    </div>

    <div class="card ctl">
      <label class="sl"><span>F1 <b class="mono">{Math.round(f1)} Hz</b></span><input type="range" min={F1.lo} max={F1.hi} step="10" value={f1} aria-label="First formant F1 in hertz" oninput={(e) => ((f1 = Number(e.currentTarget.value)), moved())} /></label>
      <label class="sl"><span>F2 <b class="mono">{Math.round(f2)} Hz</b></span><input type="range" min={F2.lo} max={F2.hi} step="10" value={f2} aria-label="Second formant F2 in hertz" oninput={(e) => ((f2 = Number(e.currentTarget.value)), moved())} /></label>
      <label class="sl"><span>Pitch <b class="mono">{Math.round(f0)} Hz</b></span><input type="range" min="80" max="300" step="5" value={f0} aria-label="Pitch in hertz" oninput={(e) => (f0 = Number(e.currentTarget.value))} /></label>
      <div class="row">
        <Button variant="secondary" class="play" disabled={!sound} onclick={play}>{sound ? '🔊 Play' : '🔇 Sounds are off'}</Button>
        <span class="goal">Target {step + 1} of {targets.length}: <b>{VOWELS[target].name}</b>{built.includes(target) ? ' ✓' : ''}</span>
        {#if built.includes(target) && step < targets.length - 1}
          <Button class="next-vowel" onclick={next}>Next ➜</Button>
        {/if}
      </div>
    </div>

    <div class="say">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p class="say-text" aria-live="polite">{message.text}</p>
    </div>
  </section>
</div>

<style>
  .build {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .chart-card {
    padding: 10px 12px;
  }
  .eyebrow {
    margin: 0 0 6px;
  }
  .chart-wrap {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .yl {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font-size: 12px;
    color: var(--ink-soft);
  }
  .chart {
    width: 400px;
    height: auto;
    cursor: crosshair;
  }
  .xl {
    margin: 2px 0 0;
    text-align: center;
    font-size: 12px;
    color: var(--ink-soft);
  }
  .bg {
    fill: var(--surface-2);
  }
  .grid {
    stroke: var(--line);
  }
  .tl {
    font-size: 9px;
    fill: var(--ink-soft);
    font-family: var(--font-mono);
    text-anchor: middle;
  }
  .tl.start {
    text-anchor: start;
  }
  .tl.end {
    text-anchor: end;
  }
  .zone {
    fill: color-mix(in srgb, var(--accent) 12%, transparent);
    stroke: color-mix(in srgb, var(--accent) 50%, var(--line));
    stroke-width: 1.5;
    stroke-dasharray: 4 3;
  }
  .zone.tgt {
    stroke: var(--accent);
    stroke-width: 2.5;
    stroke-dasharray: none;
  }
  .zone.ok {
    fill: color-mix(in srgb, var(--mint) 25%, transparent);
    stroke: var(--mint);
  }
  .zl {
    font-size: 13px;
    font-weight: 700;
    fill: var(--ink);
    text-anchor: middle;
    pointer-events: none;
  }
  .you {
    fill: var(--sun);
    stroke: var(--ink);
    stroke-width: 2;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .spec,
  .ctl {
    padding: 10px 12px;
  }
  .spec svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .bar {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .env {
    fill: none;
    stroke: var(--ink-soft);
    stroke-width: 1.5;
    stroke-dasharray: 4 3;
  }
  .fline {
    stroke: var(--sun-deep);
    stroke-width: 1;
    stroke-dasharray: 2 3;
  }
  .ctl {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .sl {
    display: grid;
    grid-template-columns: 120px 1fr;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-small);
  }
  input[type='range'] {
    width: 100%;
    height: 44px;
    accent-color: var(--primary);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 4px;
  }
  .goal {
    flex: 1;
    font-size: var(--fs-small);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .say-text {
    margin: 0;
    flex: 1;
    padding: 8px 12px;
    border-radius: var(--radius);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    font-size: var(--fs-small);
    line-height: 1.35;
  }
</style>
