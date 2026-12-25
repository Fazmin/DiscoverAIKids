<!--
  Sound Waves (World 4). Tap a sound to hear it and see the shape of its wave: a clap
  is short and spiky, a whistle is smooth wiggles, a drum is big slow wiggles, a
  "hello" hum is bumpy wiggles in two parts. Then a matching game: "Which wave is the
  whistle?" Every sound is made in code (no recordings, no microphone). With sounds
  turned off, the waves are still drawn.

  props: { sounds?: ('clap' | 'whistle' | 'drum' | 'hum')[],   // cards to explore (default: all four)
           rounds?: ('clap' | 'whistle' | 'drum' | 'hum')[],   // one matching question each (default: whistle, clap, drum)
           seed?: number }
  metrics: { sounds, matched, mistakes, plays }   // plays: every time a sound was played
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { synth, SOUND_KINDS, type SoundKind } from '$lib/sims/waves';
  import { sfx } from '$lib/sound';
  import { playSamples, soundsOn } from './parts/synthAudio';
  import WaveLine from './parts/WaveLine.svelte';
  import { seeded, shuffled, type ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  const INFO: Record<SoundKind, { name: string; emoji: string; seen: string; hint: string }> = {
    clap: { name: 'clap', emoji: '👏', seen: 'A clap makes one quick, spiky burst!', hint: 'A clap is one quick burst. Look for the spiky one!' },
    whistle: { name: 'whistle', emoji: '😗', seen: 'A whistle makes smooth, even wiggles.', hint: 'A whistle is smooth. Look for even wiggles!' },
    drum: { name: 'drum', emoji: '🥁', seen: 'A drum makes big, slow wiggles that fade away.', hint: 'A drum goes boom. Look for big, slow wiggles!' },
    hum: { name: 'hello hum', emoji: '🗣️', seen: 'A hello hum has bumpy wiggles in two parts: hel-lo!', hint: 'Hel-lo has two parts. Look for two bumpy humps!' },
  };
  const LETTERS = ['A', 'B', 'C'];
  const known = (list: unknown, fallback: SoundKind[]): SoundKind[] => {
    const ok = Array.isArray(list) ? list.filter((k): k is SoundKind => SOUND_KINDS.includes(k)) : [];
    return ok.length ? ok : fallback;
  };

  // Activities are re-created for every step, so reading props once is intended.
  // svelte-ignore state_referenced_locally
  const cfg = { sounds: known(props.sounds, SOUND_KINDS), rounds: known(props.rounds, ['whistle', 'clap', 'drum']), seed: Number(props.seed ?? 4) };
  const rand = seeded(cfg.seed * 131 + 7);
  const choices: SoundKind[][] = cfg.rounds.map((target) => {
    const others = shuffled(
      cfg.sounds.filter((k) => k !== target),
      rand,
    ).slice(0, 2);
    return shuffled([target, ...others], rand);
  });
  const samples = new Map<SoundKind, Float32Array>();

  let phase = $state<'explore' | 'match' | 'done'>('explore');
  let heard = $state<Record<string, number>>({});
  let round = $state(0);
  let solved = $state(false);
  let shaking = $state<SoundKind | null>(null);
  let message = $state({ mood: 'talk', text: soundsOn() ? 'Tap a sound to hear it and see its wave!' : 'Sounds are off, but you can still see each wave. Tap one!' });
  let mistakes = 0;
  let plays = 0;

  const heardCount = $derived(cfg.sounds.filter((k) => heard[k]).length);
  const allHeard = $derived(heardCount === cfg.sounds.length);
  const target = $derived(cfg.rounds[round]);

  function sound(k: SoundKind) {
    plays += 1;
    let s = samples.get(k);
    if (!s) samples.set(k, (s = synth(k)));
    playSamples(s, 22050, k === 'whistle' ? 0.22 : 0.32);
  }

  function play(k: SoundKind) {
    sound(k);
    heard[k] = (heard[k] ?? 0) + 1;
    const done = cfg.sounds.every((s) => heard[s]);
    message = { mood: 'talk', text: done && heard[k] === 1 ? `${INFO[k].seen} You saw every wave!` : INFO[k].seen };
  }

  function startMatch() {
    phase = 'match';
    round = 0;
    solved = false;
    sfx.pop();
    message = { mood: 'think', text: `Look at the shapes. Which one is the ${INFO[target].name}?` };
  }

  function pick(k: SoundKind) {
    if (solved || phase !== 'match') return;
    if (k !== target) {
      mistakes += 1;
      shaking = k;
      setTimeout(() => (shaking = null), 450);
      sfx.soft();
      message = { mood: 'think', text: `Not that one. ${INFO[target].hint}` };
      return;
    }
    solved = true;
    if (round === cfg.rounds.length - 1) {
      phase = 'done';
      sfx.fanfare();
      message = { mood: 'cheer', text: 'You can read sound waves! A computer reads them too, as lots of numbers.' };
      oncomplete({ sounds: heardCount, matched: cfg.rounds.length, mistakes, plays });
    } else {
      sfx.chime();
      message = { mood: 'cheer', text: `Yes! ${INFO[k].seen}` };
    }
  }

  function nextRound() {
    round += 1;
    solved = false;
    sfx.pop();
    message = { mood: 'think', text: `Which wave is the ${INFO[cfg.rounds[round]].name}?` };
  }

  function backToSounds() {
    phase = 'explore';
    sfx.pop();
    message = { mood: 'talk', text: 'Tap any sound to see its wave again.' };
  }
</script>

<div class="sw tier-{tier}">
  {#if phase === 'explore'}
    <div class="cards" style="--n: {cfg.sounds.length}">
      {#each cfg.sounds as k (k)}
        <button class={['sound-card', { heard: heard[k] }]} data-sound={k} onclick={() => play(k)}>
          <span class="emoji s-emoji" aria-hidden="true">{INFO[k].emoji}</span>
          <span class="s-name">{INFO[k].name}</span>
          <span class="wave-box">
            {#if heard[k]}
              <WaveLine kind={k} width={210} height={90} drawKey={heard[k]} label="The {INFO[k].name} wave" />
            {:else}
              <span class="tap"><span aria-hidden="true">▶ </span>Tap to hear</span>
            {/if}
          </span>
        </button>
      {/each}
    </div>
  {:else}
    <div class="ask">
      <p class="question">
        Which wave is the <b>{INFO[target].name}</b>? <span class="emoji">{INFO[target].emoji}</span>
      </p>
      <Button variant="secondary" class="hear-it" onclick={() => sound(target)}>🔊 Hear it</Button>
    </div>
    <div class="choices">
      {#each choices[round] as k, i (k)}
        <button
          class={['wave-choice', { shake: shaking === k, right: solved && k === target }]}
          data-sound={k}
          aria-label="Wave {LETTERS[i]}"
          onclick={() => pick(k)}
        >
          <span class="letter">{LETTERS[i]}</span>
          <WaveLine kind={k} width={280} height={110} label="Wave {LETTERS[i]}" />
          <span class="verdict">{solved && k === target ? `✓ The ${INFO[k].name}` : ''}</span>
        </button>
      {/each}
    </div>
  {/if}

  <div class="say">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p class="say-text" aria-live="polite">{message.text}</p>
    {#if phase === 'explore'}
      {#if !allHeard}
        <span class="muted">Tap {cfg.sounds.length - heardCount} more</span>
      {/if}
      <Button variant="sun" class="start-match" disabled={!allHeard} onclick={startMatch}>Matching game ▶</Button>
    {:else if phase === 'match' && solved}
      <Button class="go-on" onclick={nextRound}>Keep going ➜</Button>
    {:else if phase === 'done'}
      <Button variant="secondary" class="again" onclick={backToSounds}>See the sounds again</Button>
    {/if}
  </div>
</div>

<style>
  .sw {
    display: flex;
    flex-direction: column;
    gap: 20px;
    width: 100%;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 16px;
  }
  .sound-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    min-height: 250px;
    padding: 16px 12px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .sound-card:hover {
    transform: translateY(-3px);
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .sound-card.heard {
    border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
    background: color-mix(in srgb, var(--accent) 6%, var(--surface));
  }
  .s-emoji {
    font-size: 54px;
  }
  .s-name {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
    text-transform: capitalize;
  }
  .wave-box {
    display: grid;
    place-items: center;
    width: 100%;
    height: 100px;
    border-radius: var(--radius);
    background: var(--surface-2);
    padding: 4px;
  }
  .tap {
    color: var(--ink-soft);
    font-family: var(--font-heading);
    font-size: var(--fs-small);
  }
  .ask {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 18px;
  }
  .question {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--fs-h3);
  }
  .question .emoji {
    font-size: 1.3em;
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }
  .wave-choice {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-height: 190px;
    padding: 30px 12px 10px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
  }
  .wave-choice:hover {
    transform: translateY(-3px);
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .wave-choice.shake {
    animation: wiggle 0.45s ease;
    border-color: var(--rose);
  }
  .wave-choice.right {
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .letter {
    position: absolute;
    top: 8px;
    left: 12px;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--surface-2);
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .verdict {
    min-height: 1.4em;
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 18px 8px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--pop-sm);
    align-self: center;
    max-width: 1000px;
  }
  .say-text {
    margin: 0;
    flex: 1;
    font-family: var(--font-heading);
    font-weight: 500;
  }
  .muted {
    color: var(--ink-soft);
    font-size: var(--fs-small);
    white-space: nowrap;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
