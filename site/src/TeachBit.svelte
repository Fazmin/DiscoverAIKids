<!--
  The front page's first panel is a lesson: teach Bit two fruits, then watch it meet a green
  apple. Bit really learns, by finding the most similar fruit it has been shown (1-nearest
  neighbour on colour and roundness), so if you teach it nonsense it believes nonsense.
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import { sfx } from '$lib/sound';

  let { play }: { play: string } = $props();

  type Label = 'apple' | 'banana';
  // hue: 0 is red, 50 yellow, 100 green. round: 0 is long, 100 is a ball.
  const RED = { pic: '🍎', name: 'red apple', hue: 0, round: 95 };
  const YELLOW = { pic: '🍌', name: 'banana', hue: 52, round: 15 };
  const GREEN = { pic: '🍏', name: 'green apple', hue: 100, round: 95 };
  const LESSONS = [RED, YELLOW, RED, YELLOW];
  type Fruit = typeof RED;

  let seen = $state<{ fruit: Fruit; label: Label }[]>([]);
  let stage = $state<'teach' | 'guess' | 'again' | 'done'>('teach');
  let first = $state<Label | null>(null);

  const gap = (a: Fruit, b: Fruit) => Math.hypot(a.hue - b.hue, (a.round - b.round) * 0.4);
  const guessFor = (f: Fruit): Label => seen.reduce((best, s) => (gap(s.fruit, f) < gap(best.fruit, f) ? s : best)).label;

  const fruit = $derived(stage === 'teach' ? LESSONS[seen.length] : GREEN);
  const guess = $derived(seen.length ? guessFor(GREEN) : null);
  const a = (l: Label) => (l === 'apple' ? 'an apple' : 'a banana');
  const line = $derived.by(() => {
    if (stage === 'teach') return ['I’m Bit! I don’t know any fruit yet. What’s this?', 'Got it! And this one?', 'Thanks! What about this?', 'One more, please!'][seen.length];
    if (stage === 'guess') return guess === 'banana' ? 'Ooh, a new one! It isn’t red, so… a banana?' : 'Ooh, a new one! Is it an apple?';
    if (stage === 'again') return `Here’s another green one. I say it’s ${a(guess!)}!`;
    return first === 'apple' ? 'Now I know apples can be green. Thank you!' : 'Green means banana. That’s what you taught me!';
  });
  const mood = $derived(stage === 'teach' ? (seen.length ? 'talk' : 'wave') : stage === 'guess' ? 'think' : 'cheer');

  function teach(label: Label) {
    sfx.pop();
    seen.push({ fruit, label });
    if (stage === 'teach') {
      if (seen.length === LESSONS.length) stage = 'guess';
    } else {
      first = label;
      stage = 'again';
    }
  }
  function finish() {
    sfx.chime();
    stage = 'done';
  }
  function restart() {
    seen = [];
    first = null;
    stage = 'teach';
  }
</script>

<div class="teach" role="group" aria-label="Teach Bit about fruit">
  <div class="talk" aria-live="polite">
    {#key line}<SpeechBubble tail="bottom">{line}</SpeechBubble>{/key}
  </div>
  <div class="stand">
    <span class="bit"><Bit size={230} {mood} hat={null} antenna={null} lipSync={false} /></span>
    {#if stage !== 'done'}
      {#key `${stage}${seen.length}`}<span class="fruit emoji sticker" role="img" aria-label={fruit.name}>{fruit.pic}</span>{/key}
    {/if}
  </div>
  <div class="tray">
    {#if stage === 'teach'}
      <button type="button" onclick={() => teach('apple')}>Apple</button>
      <button type="button" onclick={() => teach('banana')}>Banana</button>
    {:else if stage === 'guess'}
      <button type="button" onclick={() => teach('apple')}>{guess === 'apple' ? 'Yes, an apple' : 'No, it’s an apple'}</button>
      <button type="button" onclick={() => teach('banana')}>{guess === 'banana' ? 'Yes, a banana' : 'No, it’s a banana'}</button>
    {:else if stage === 'again'}
      <button type="button" class="wide" onclick={finish}>That’s what I taught you!</button>
    {:else}
      <p class="moral"><b>That’s machine learning.</b> Bit only knows what it was shown, so the examples matter.</p>
      <a href={play} data-sveltekit-reload>Teach Bit more</a>
      <button type="button" onclick={restart}>Start over</button>
    {/if}
    <div class="memory">
      <span>Bit has seen:</span>
      {#each seen as s, i (i)}<span class="mem"><span class="emoji" aria-hidden="true">{s.fruit.pic}</span>{s.label}</span>{:else}<span class="none">nothing yet</span>{/each}
    </div>
  </div>
</div>

<style>
  .teach {
    display: grid;
    justify-items: center;
    width: min(460px, 100%);
    margin-inline: auto;
  }
  .talk {
    display: grid;
    align-items: end;
    min-height: 118px;
    padding: 0 8px 22px;
    color: var(--ink);
  }
  .stand {
    position: relative;
    display: grid;
    place-items: end center;
    width: 100%;
    margin-bottom: -26px;
  }
  .bit :global(svg) {
    display: block;
  }
  .fruit {
    position: absolute;
    right: 5%;
    bottom: 44px;
    font-size: 92px;
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .tray {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
    width: 100%;
    padding: 18px 18px 14px;
    border: var(--w-bold) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    color: var(--ink);
  }
  .tray > button,
  .tray > a {
    display: grid;
    place-items: center;
    flex: 1 1 40%;
    min-height: 58px;
    padding: 6px 14px;
    border: var(--w-line) solid #1b1838;
    border-radius: var(--radius-pill);
    background: var(--sun);
    color: #1b1838;
    font-family: var(--font-display);
    font-size: 21px;
    line-height: 1.1;
    text-decoration: none;
    cursor: pointer;
    transition: transform var(--dur-fast) var(--ease-out);
  }
  .tray > a {
    background: var(--primary);
    color: var(--primary-ink);
    border-color: var(--edge);
  }
  .tray > a + button {
    background: var(--surface);
    border-color: var(--edge);
    color: var(--ink);
  }
  .tray > :is(button, a):hover {
    transform: translateY(-2px);
  }
  .tray > :is(button, a):active {
    transform: translateY(2px);
  }
  .moral {
    flex: 1 0 100%;
    margin: 0;
    font-size: 18px;
    text-align: center;
  }
  .memory {
    flex: 1 0 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 4px 8px;
    min-height: 32px;
    color: var(--ink-soft);
    font-size: 15px;
  }
  .mem {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--ink);
    font-size: 14px;
    font-weight: 700;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .mem .emoji {
    font-size: 21px;
  }
  @media (max-width: 640px) {
    .bit {
      zoom: 0.8;
    }
    .fruit {
      font-size: 76px;
      right: 2%;
    }
  }
</style>
