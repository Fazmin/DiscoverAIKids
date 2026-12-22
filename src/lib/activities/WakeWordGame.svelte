<!--
  Wake-Word Game (World 4). Bit is a pretend voice helper in sleep mode. People say
  things one at a time; for each one the child decides: should Bit wake up, or stay
  asleep? Only the wake word should wake Bit. Sound-alike words are the tricky ones,
  and Bit explains that real voice helpers can be fooled by them too. Turn-based, no
  timer; a wrong choice gets a hint and another try.

  props: { wakeWord?: string,                       // shown on screen, default "Hey Bit"
           phrases: [{ text, who?, wake: boolean, why }] }   // who: an emoji for the speaker
  metrics: { correct, phrases, mistakes }   // correct: right on the first try
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Phrase = { text: string; who?: string; wake: boolean; why?: string };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const cfg = { wakeWord: String(props.wakeWord ?? 'Hey Bit'), phrases: (props.phrases ?? []) as Phrase[] };
  const people = ['👧', '🧒', '👵', '👦', '👩', '👴', '🧑', '👨'];

  let index = $state(0);
  let answered = $state(false);
  let awake = $state(false);
  let shaking = $state(false);
  let finished = $state(false);
  let message = $state({ mood: 'idle', text: `I'm in sleep mode. Only my wake word, “${cfg.wakeWord}”, should wake me!` });
  let correct = 0;
  let mistakes = 0;
  let missed = false;

  const phrase = $derived(cfg.phrases[index]);

  function choose(wake: boolean) {
    if (answered || !phrase) return;
    if (wake !== phrase.wake) {
      mistakes += 1;
      missed = true;
      shaking = true;
      setTimeout(() => (shaking = false), 450);
      sfx.soft();
      message = {
        mood: 'think',
        text: phrase.wake ? `Look again! Did they say “${cfg.wakeWord}”?` : `Hmm. Is that exactly “${cfg.wakeWord}”? Look closely.`,
      };
      return;
    }
    if (!missed) correct += 1;
    answered = true;
    awake = phrase.wake;
    const last = index === cfg.phrases.length - 1;
    if (last) {
      finished = true;
      sfx.fanfare();
      message = {
        mood: 'cheer',
        text: 'All done! Voice helpers listen for one special word. Words that sound alike can trick them, so they make mistakes.',
      };
      oncomplete({ correct, phrases: cfg.phrases.length, mistakes });
    } else {
      sfx.chime();
      message = { mood: phrase.wake ? 'cheer' : 'idle', text: phrase.why ?? (phrase.wake ? "That's my wake word! I'm awake." : 'Right! That is not my wake word.') };
    }
  }

  function goOn() {
    index += 1;
    answered = false;
    awake = false;
    missed = false;
    sfx.pop();
    message = { mood: 'idle', text: 'Back to sleep mode… Zzz. What did they say next?' };
  }
</script>

<div class="ww tier-{tier}">
  <section class="bit-side card">
    <div class={['bit-wrap', { asleep: !awake }]}>
      <Bit size={tier === 1 ? 150 : 120} mood={awake ? 'cheer' : message.mood === 'think' ? 'think' : 'idle'} color={avatarColor} upgraded={tier === 2} />
      {#if !awake}<span class="zzz" aria-hidden="true">💤</span>{/if}
    </div>
    <span class={['mode chip', { on: awake }]}>{awake ? '👂 Awake and listening' : '😴 Sleep mode'}</span>
    <p class="wake-word">Wake word: <b>“{cfg.wakeWord}”</b></p>
  </section>

  <section class="talk">
    {#if phrase}
      <p class="count">{index + 1} of {cfg.phrases.length}</p>
      {#key index}
        <div class={['bubble-row', { shake: shaking }]}>
          <span class="emoji who" aria-hidden="true">{phrase.who ?? people[index % people.length]}</span>
          <p class="bubble phrase-text">“{phrase.text}”</p>
        </div>
      {/key}
      <div class="choices">
        <button class={['choice choice-wake', { picked: answered && phrase.wake }]} onclick={() => choose(true)} disabled={answered}>
          <span class="emoji c-emoji">⏰</span> Wake up!
        </button>
        <button class={['choice choice-sleep', { picked: answered && !phrase.wake }]} onclick={() => choose(false)} disabled={answered}>
          <span class="emoji c-emoji">😴</span> Stay asleep
        </button>
      </div>
    {/if}
    <div class="say">
      <p class="say-text" aria-live="polite">{message.text}</p>
      {#if answered && !finished}
        <Button class="go-on" onclick={goOn}>Keep going ➜</Button>
      {/if}
    </div>
  </section>
</div>

<style>
  .ww {
    display: grid;
    grid-template-columns: 300px minmax(0, 1fr);
    gap: 22px;
    align-items: stretch;
  }
  .card {
    padding: 20px;
  }
  .bit-side {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  .bit-wrap {
    position: relative;
    transition: filter var(--dur-slow) var(--ease-out);
  }
  .bit-wrap.asleep {
    filter: saturate(0.6) brightness(0.92);
  }
  .zzz {
    position: absolute;
    top: 4px;
    right: -18px;
    font-size: 44px;
    animation: drift 3s ease-in-out infinite;
  }
  @keyframes drift {
    0%,
    100% {
      transform: translateY(0);
      opacity: 0.85;
    }
    50% {
      transform: translateY(-8px);
      opacity: 1;
    }
  }
  .mode {
    font-size: var(--fs-small);
  }
  .mode.on {
    background: var(--mint-soft);
    color: var(--ink);
  }
  .wake-word {
    margin: 0;
    color: var(--ink-soft);
    text-align: center;
  }
  .wake-word b {
    color: var(--ink);
  }
  .talk {
    display: flex;
    flex-direction: column;
    gap: 16px;
    justify-content: center;
  }
  .count {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
    font-family: var(--font-heading);
  }
  .bubble-row {
    display: flex;
    align-items: center;
    gap: 16px;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .bubble-row.shake {
    animation: wiggle 0.45s ease;
  }
  .who {
    font-size: 64px;
  }
  .bubble {
    position: relative;
    margin: 0;
    padding: 18px 26px;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--pop);
    font-family: var(--font-display);
    font-size: var(--fs-h2);
    font-weight: var(--display-weight);
  }
  .choices {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
  .choice {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: 96px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    font-family: var(--font-display);
    font-size: var(--fs-h3);
    font-weight: var(--display-weight);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast),
      background var(--dur-fast);
  }
  .choice:hover:not(:disabled) {
    transform: translateY(-3px);
    border-color: var(--accent);
  }
  .choice:disabled {
    cursor: default;
    opacity: 0.6;
  }
  .choice.picked {
    opacity: 1;
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .c-emoji {
    font-size: 40px;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 72px;
    padding: 10px 12px 10px 20px;
    border-radius: var(--radius-lg);
    background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  }
  .say-text {
    flex: 1;
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
  }
  .tier-2 .say-text,
  .tier-2 .bubble {
    font-family: var(--font-body);
  }
</style>
