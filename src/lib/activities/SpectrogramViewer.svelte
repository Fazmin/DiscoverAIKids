<!--
  Spectrogram Viewer (Lab 7). Sounds made in code (a rising whistle, two claps, a chord,
  voice-like vowels) shown as a waveform and as a spectrogram computed with an FFT.
  Click the spectrogram to see the spectrum of one slice. A short or long FFT window
  shows the trade-off between sharp timing and sharp frequencies. Sounds play through
  Web Audio only when the child's Sounds setting is on; the pictures work either way.
  No microphone.

  Modes:
  - explore: look at the sounds and inspect slices.
  - vowels:  compare "ah", "ee" and "oo", then name two mystery vowels spoken at other
             pitches (formants, not pitch, tell vowels apart).
  - build:   build vowels from two formants, like early text-to-speech
             (see parts/SpectrogramViewer-Build.svelte).

  props: { mode?: 'explore' | 'vowels' | 'build',
           sounds?: ('whistle' | 'claps' | 'chord' | 'ah' | 'ee' | 'oo')[],   // explore (default: whistle, claps, chord, ah)
           need?: number,                                                       // explore: sounds to view (default: all of them)
           targets?: ('ah' | 'ee' | 'oo')[] }                                   // build (default: ee, ah)
  metrics: explore { sounds, slices, plays, windows }
           vowels  { solved, mistakes, plays }
           build   { built, plays }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { MYSTERY, RATE, VIEWER_INFO, VOWELS, VOWEL_KEYS, viewerSound, type ViewerSound, type VowelKey } from '$lib/sims/soundlab';
  import { sfx } from '$lib/sound';
  import Build from './parts/SpectrogramViewer-Build.svelte';
  import Plot from './parts/SpectrogramViewer-Plot.svelte';
  import { playSamples, soundsOn } from './parts/synthAudio';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const mode: 'explore' | 'vowels' | 'build' = ['vowels', 'build'].includes(props.mode) ? props.mode : 'explore';
  const EXPLORABLE: ViewerSound[] = ['whistle', 'claps', 'chord', 'ah', 'ee', 'oo'];
  // svelte-ignore state_referenced_locally
  const chosen = Array.isArray(props.sounds) ? (props.sounds as ViewerSound[]).filter((s) => EXPLORABLE.includes(s)) : [];
  const sounds: ViewerSound[] = mode === 'vowels' ? ['ah', 'ee', 'oo', 'mystery1', 'mystery2'] : chosen.length ? chosen : ['whistle', 'claps', 'chord', 'ah'];
  // svelte-ignore state_referenced_locally
  const need = Math.max(1, Math.min(sounds.length, Number(props.need ?? sounds.length)));
  // svelte-ignore state_referenced_locally
  const targets: VowelKey[] = (Array.isArray(props.targets) ? (props.targets as VowelKey[]).filter((v) => VOWEL_KEYS.includes(v)) : []).length
    ? (props.targets as VowelKey[]).filter((v) => VOWEL_KEYS.includes(v))
    : ['ee', 'ah'];
  const WINDOWS = [
    { size: 256, label: 'Short window', note: '16 ms: sharp in time, blurry in frequency' },
    { size: 1024, label: 'Long window', note: '64 ms: sharp in frequency, blurry in time' },
    { size: 512, label: 'Medium', note: '32 ms: a balance' },
  ];

  const sound = soundsOn();
  let current = $state<ViewerSound>(sounds[0]);
  let size = $state(512);
  let slice = $state(40);
  let seen = $state(new Set<ViewerSound>([sounds[0]]));
  let windows = $state(new Set<number>([512]));
  let slices = $state(0);
  let guides = $state(mode === 'vowels');
  let solved = $state(new Set<ViewerSound>());
  let mistakes = 0;
  let plays = 0;
  let done = false;
  let message = $state({
    mood: 'talk',
    text:
      mode === 'vowels'
        ? 'The same voice says “ah”, “ee” and “oo”. Compare the bright bands (formants), then name the mystery vowels.'
        : `${sound ? 'Press Play to hear each sound. ' : 'Sounds are off in your settings, so you can see the sounds but not hear them. '}Then click the spectrogram to see one slice.`,
  });

  const samples = $derived(viewerSound(current));
  const isMystery = $derived(current === 'mystery1' || current === 'mystery2');
  const guideLines = $derived(
    guides
      ? (['ah', 'ee'] as VowelKey[]).flatMap((k) => [
          { f: VOWELS[k].f1, label: `${VOWELS[k].name} F1` },
          { f: VOWELS[k].f2, label: `${VOWELS[k].name} F2` },
        ])
      : [],
  );

  function finish(metrics: Record<string, number>) {
    if (done) return;
    done = true;
    sfx.fanfare();
    oncomplete(metrics);
  }

  function checkExplore() {
    if (mode !== 'explore' || done) return;
    if (seen.size >= need && slices > 0) {
      finish({ sounds: seen.size, slices, plays, windows: windows.size });
      message = { mood: 'cheer', text: 'Each column of a spectrogram is one FFT of a short slice. Speech recognisers start from pictures like these.' };
    }
  }

  function choose(k: ViewerSound) {
    current = k;
    seen = new Set([...seen, k]);
    slice = 40;
    sfx.pop();
    message = { mood: 'talk', text: VIEWER_INFO[k].about };
    checkExplore();
  }

  function play() {
    if (!sound) return;
    plays += 1;
    playSamples(samples, RATE, 0.45);
  }

  function onslice(f: number) {
    slice = f;
    slices += 1;
    checkExplore();
  }

  function setWindow(n: number) {
    size = n;
    const more = !windows.has(n);
    windows = new Set([...windows, n]);
    sfx.pop();
    // Exploring after finishing still counts (for badges).
    if (done && more && mode === 'explore') oncomplete({ sounds: seen.size, slices, plays, windows: windows.size });
    const w = WINDOWS.find((x) => x.size === n)!;
    message = { mood: 'think', text: `${w.label}: ${w.note}. Look at the claps and the chord to see the difference.` };
  }

  function answer(v: VowelKey) {
    if (!isMystery || solved.has(current)) return;
    const right = MYSTERY[current as 'mystery1' | 'mystery2'];
    if (v !== right) {
      mistakes += 1;
      sfx.soft();
      message = { mood: 'think', text: `Not quite. Ignore the spacing of the lines (that's the pitch) and look at where the bright bands sit. Compare them with ${VOWELS.ah.name}, ${VOWELS.ee.name} and ${VOWELS.oo.name}.` };
      return;
    }
    solved = new Set([...solved, current]);
    if (solved.size === 2) {
      message = { mood: 'cheer', text: `Both right! Different voices, same formant pattern. That pattern is one of the clues a speech recogniser uses.` };
      finish({ solved: 2, mistakes, plays });
    } else {
      sfx.chime();
      message = { mood: 'cheer', text: `Yes, it's ${VOWELS[v].name}: the harmonics are spaced differently (a ${current === 'mystery1' ? 'higher' : 'lower'} voice), but the bright bands match. Now the other mystery.` };
    }
  }
</script>

{#if mode === 'build'}
  <Build {tier} {avatarColor} {targets} oncomplete={finish} />
{:else}
  <div class="sv tier-{tier}" data-mode={mode}>
    <section class="left">
      <p class="eyebrow">Sounds</p>
      <div class="list" role="radiogroup" aria-label="Sound">
        {#each sounds as k (k)}
          <button class={['snd', { on: current === k, seen: seen.has(k), solved: solved.has(k) }]} role="radio" aria-checked={current === k} data-sound={k} onclick={() => choose(k)}>
            <span class="emoji">{VIEWER_INFO[k].emoji}</span>
            <span>{VIEWER_INFO[k].name}{solved.has(k) ? ' ✓' : ''}</span>
          </button>
        {/each}
      </div>
      <Button variant="secondary" class="play" disabled={!sound} onclick={play}>{sound ? '🔊 Play' : '🔇 Sounds are off'}</Button>
      {#if mode === 'explore'}
        <p class="eyebrow">FFT window</p>
        <div class="wins" role="radiogroup" aria-label="FFT window length">
          {#each WINDOWS.slice(0, 2) as w (w.size)}
            <button class={['win', { on: size === w.size }]} role="radio" aria-checked={size === w.size} data-window={w.size} onclick={() => setWindow(size === w.size ? 512 : w.size)}>
              {w.label} <span class="mono">{w.size}</span>
            </button>
          {/each}
        </div>
      {:else}
        <label class="toggle"><input type="checkbox" bind:checked={guides} /> Show formant guides</label>
      {/if}
    </section>

    <section class="card main">
      <p class="eyebrow">{VIEWER_INFO[current].name} · {(samples.length / RATE).toFixed(2)} s · {size}-sample FFT</p>
      <Plot {samples} rate={RATE} {size} {slice} {onslice} guides={guideLines} />
      <div class="nudge">
        <button class="arrow" aria-label="Earlier slice" onclick={() => onslice(Math.max(0, slice - 3))}>◀</button>
        <span class="tiny">Slice at <span class="mono">{((slice * 128) / RATE).toFixed(2)} s</span> (click the spectrogram or use the arrows)</span>
        <button class="arrow" aria-label="Later slice" onclick={() => onslice(slice + 3)}>▶</button>
      </div>
    </section>

    <div class="say">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p class="say-text" aria-live="polite">{message.text}</p>
      {#if mode === 'vowels' && isMystery}
        <div class="answers" role="group" aria-label="Which vowel is it?">
          {#each VOWEL_KEYS as v (v)}
            <button class="ans" data-vowel={v} disabled={solved.has(current)} onclick={() => answer(v)}>{VOWELS[v].name}</button>
          {/each}
        </div>
      {:else if mode === 'explore'}
        <span class="tiny prog">Sounds seen <span class="mono">{seen.size}/{need}</span> · slices <span class="mono">{slices}</span></span>
      {/if}
    </div>
  </div>
{/if}

<style>
  .sv {
    display: grid;
    grid-template-columns: 196px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .left {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .eyebrow {
    margin: 0;
  }
  .list,
  .wins {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .snd,
  .win,
  .arrow,
  .ans {
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-small);
    padding: 0 10px;
    display: flex;
    align-items: center;
    gap: 8px;
    text-align: left;
  }
  .snd.on,
  .win.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .snd.seen:not(.on) {
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .snd.solved:not(.on) {
    border-color: var(--mint);
  }
  .win {
    justify-content: space-between;
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-small);
    min-height: 44px;
  }
  .toggle input {
    width: 20px;
    height: 20px;
    accent-color: var(--primary);
  }
  .main {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .nudge {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .arrow {
    min-width: 44px;
    justify-content: center;
  }
  .tiny {
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .nudge .tiny {
    flex: 1;
    text-align: center;
  }
  .say {
    grid-column: 1 / -1;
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
  .answers {
    display: flex;
    gap: 6px;
  }
  .ans {
    justify-content: center;
    min-width: 70px;
    font-weight: 700;
  }
  .ans:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .prog {
    white-space: nowrap;
  }

  /* iPad held upright: the sounds above the plot. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .sv {
      grid-template-columns: minmax(0, 1fr);
    }
    .sv > :first-child {
      justify-self: center;
    }
  }
</style>
