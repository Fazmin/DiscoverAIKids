<!--
  Help the voice helper (World 4). A person asks a question; the child taps the
  helper's four steps in the right order: hear the wake word → turn speech into words →
  find an answer → talk back with a made-up voice. Each step shows what it made. A
  request can be misheard (`heard`), so the child sees the helper get a word wrong and
  asks again. The reply is read out by the computer's own voice when sounds are on.

  props: { requests: [{ said, heard?, answer, answerEmoji?, who? }], seed?: number }
         said: what the person says (it starts with the wake word);
         heard: what the helper wrongly heard the first time (optional)
  metrics: { requests, mistakes }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { speak } from '$lib/narration.svelte';
  import { sfx } from '$lib/sound';
  import { soundsOn } from './parts/synthAudio';
  import WaveLine from './parts/WaveLine.svelte';
  import { seeded, shuffled, type ActivityProps } from './types';

  type Request = { said: string; heard?: string; answer: string; answerEmoji?: string; who?: string };
  type StageId = 'wake' | 'words' | 'answer' | 'voice';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  const STAGES: { id: StageId; emoji: string; title: string; hint: string }[] = [
    { id: 'wake', emoji: '👂', title: 'Hear the wake word', hint: 'First the helper has to wake up!' },
    { id: 'words', emoji: '📝', title: 'Turn speech into words', hint: 'Next it turns the sounds into words.' },
    { id: 'answer', emoji: '💡', title: 'Find an answer', hint: 'Now it can look for an answer.' },
    { id: 'voice', emoji: '🔊', title: 'Talk back', hint: 'Last, it says the answer out loud.' },
  ];

  // svelte-ignore state_referenced_locally
  const cfg = { requests: (props.requests ?? []) as Request[], seed: Number(props.seed ?? 5) };
  const layout = shuffled(STAGES, seeded(cfg.seed * 71 + 3));

  let r = $state(0);
  let done = $state(0); // how many stages are finished for this request
  let fixed = $state(false); // the misheard words were said again
  let shaking = $state<StageId | null>(null);
  let finished = $state(false);
  let message = $state({ mood: 'talk', text: 'Which step comes first? Tap it!' });
  let mistakes = 0;

  const req = $derived(cfg.requests[r]);
  const misheard = $derived(!!req?.heard && !fixed);
  const order = (id: StageId) => STAGES.findIndex((s) => s.id === id);
  const words = $derived(req ? (misheard ? req.heard! : req.said) : '');
  const waiting = $derived(done === 2 && misheard); // stuck until the person says it again

  function tap(id: StageId) {
    if (!req || finished || done >= 4) return;
    const at = order(id);
    if (at < done) return; // already done
    if (waiting) {
      sfx.soft();
      message = { mood: 'oops', text: 'The words are wrong! Ask the person to say it again first.' };
      return;
    }
    if (at !== done) {
      mistakes += 1;
      shaking = id;
      setTimeout(() => (shaking = null), 450);
      sfx.soft();
      message = { mood: 'think', text: `Not yet! ${STAGES[done].hint}` };
      return;
    }
    done += 1;
    if (id === 'wake') {
      sfx.chime();
      message = { mood: 'talk', text: 'It heard the wake word. Now it listens to the rest!' };
    } else if (id === 'words') {
      if (misheard) {
        sfx.soft();
        message = { mood: 'oops', text: 'Oops! It heard a word wrong. Voice helpers can make mistakes.' };
      } else {
        sfx.chime();
        message = { mood: 'talk', text: 'The sounds are now written words. That is speech to text!' };
      }
    } else if (id === 'answer') {
      sfx.chime();
      message = { mood: 'think', text: 'It found an answer. Now it needs to say it.' };
    } else {
      if (soundsOn()) speak(req.answer, 'voice-helper-reply', tier);
      const last = r === cfg.requests.length - 1;
      if (last) {
        finished = true;
        sfx.fanfare();
        message = { mood: 'cheer', text: 'You helped with every question! That voice was made by a computer, not a person.' };
        oncomplete({ requests: cfg.requests.length, mistakes });
      } else {
        sfx.chime();
        message = { mood: 'cheer', text: 'It talked back! That voice is made by a computer, not a person.' };
      }
    }
  }

  function sayAgain() {
    fixed = true;
    sfx.pop();
    message = { mood: 'talk', text: 'They said it again, and this time it heard every word!' };
  }

  function nextRequest() {
    r += 1;
    done = 0;
    fixed = false;
    sfx.pop();
    message = { mood: 'talk', text: 'A new question! Which step comes first?' };
  }
</script>

<div class="vh tier-{tier}">
  {#if req}
    {#key r}
      <div class="ask">
        <span class="emoji who" aria-hidden="true">{req.who ?? '🧒'}</span>
        <p class="bubble">“{req.said}”</p>
        <span class="count">{r + 1} of {cfg.requests.length}</span>
      </div>
    {/key}
  {/if}

  <div class="stations">
    {#each layout as s (s.id)}
      {const at = $derived(order(s.id))}
      <button
        class={['station', { done: at < done, shake: shaking === s.id, oops: s.id === 'words' && at < done && misheard }]}
        data-stage={s.id}
        onclick={() => tap(s.id)}
        aria-label="{s.title}{at < done ? ' (done)' : ''}"
      >
        <span class="num">{at < done ? at + 1 : '?'}</span>
        <span class="emoji st-emoji">{s.emoji}</span>
        <span class="st-title">{s.title}</span>
        <span class="out">
          {#if at < done && req}
            {#if s.id === 'wake'}
              <span class="mini-wave"><WaveLine kind="hum" width={150} height={34} label="The voice as a wave" /></span>
              <span class="out-text">Heard the wake word ⏰</span>
            {:else if s.id === 'words'}
              <span class="out-text words">{misheard ? '❓' : '✓'} “{words}”</span>
            {:else if s.id === 'answer'}
              <span class="out-text"><span class="emoji">{req.answerEmoji ?? '💡'}</span> Found it!</span>
            {:else}
              <span class="out-text">🔊 “{req.answer}”</span>
            {/if}
          {/if}
        </span>
      </button>
    {/each}
  </div>

  <div class="say">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p class="say-text" aria-live="polite">{message.text}</p>
    {#if waiting}
      <Button variant="sun" class="say-again" onclick={sayAgain}>🔁 Say it again</Button>
    {:else if done >= 4 && !finished}
      <Button class="go-on" onclick={nextRequest}>Ask another ➜</Button>
    {/if}
  </div>
</div>

<style>
  .vh {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 100%;
  }
  .ask {
    display: flex;
    align-items: center;
    gap: 16px;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .who {
    font-size: 56px;
  }
  .bubble {
    margin: 0;
    padding: 14px 24px;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--pop);
    font-family: var(--font-display);
    font-size: var(--fs-h3);
    font-weight: var(--display-weight);
  }
  .count {
    margin-left: auto;
    color: var(--ink-soft);
    font-family: var(--font-heading);
    font-size: var(--fs-small);
  }
  .stations {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
  }
  .station {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-height: 220px;
    padding: 16px 10px 12px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast),
      background var(--dur-fast);
  }
  .station:hover {
    transform: translateY(-3px);
    border-color: var(--accent);
  }
  .station.done {
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .station.oops {
    border-color: var(--sun);
    background: var(--sun-soft);
  }
  .station.shake {
    animation: wiggle 0.45s ease;
    border-color: var(--rose);
  }
  .num {
    position: absolute;
    top: 8px;
    left: 10px;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--surface-2);
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .station.done .num {
    background: var(--mint);
    color: var(--mint-ink);
  }
  .st-emoji {
    font-size: 48px;
  }
  .st-title {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-small);
    text-align: center;
    line-height: 1.2;
  }
  .out {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-height: 64px;
    width: 100%;
  }
  .mini-wave {
    width: 150px;
  }
  .out-text {
    font-size: var(--fs-tiny);
    font-weight: 700;
    text-align: center;
    line-height: 1.25;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .words {
    font-family: var(--font-mono);
    font-weight: 600;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 12px 8px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--pop-sm);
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

  /* Phones. */
  @media (max-width: 640px) {
    .stations {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
