<!--
  Next-Word Story (World 7). Bit is a tiny word-pattern model: it read a small pile of
  kid-safe sentences and counted which word came after which (src/lib/sims/ngram.ts).

  mode "story": the child builds a silly story by picking one of Bit's top 3 guesses
  for the next word. Each card shows "how often I saw this" as a bar. "Peek" shows
  where the guesses came from ("after 'the' I saw 'dog' 4 times") with an example.
  mode "guess": the child guesses the next word first ("Once upon a ___"), then Bit
  shows how often it saw each word. Any guess is fine; Bit says if they matched.

  props: { mode?: 'story' | 'guess',
           goal?: number,      // story: words before "The end" is offered (default 3)
           maxWords?: number,  // story: the story ends itself at this length (default 14)
           rounds?: [{ start: string, options: (string | { word, emoji })[] }],   // guess mode
           seed?: number }
  metrics: story { words, stories } · guess { rounds, matched }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { END, contextUsed, countAfter, examplesOf, followers, showWord, storyText, tokenize, topGuesses, train, type Guess } from '$lib/sims/ngram';
  import { sfx } from '$lib/sound';
  import { seeded, shuffled, type ActivityProps } from './types';

  type Option = { word: string; emoji?: string };
  type Round = { start: string; options: Option[] };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  const model = train();
  // svelte-ignore state_referenced_locally
  const cfg = {
    mode: props.mode === 'guess' ? 'guess' : 'story',
    goal: Number(props.goal ?? 3),
    maxWords: Number(props.maxWords ?? 14),
    seed: Number(props.seed ?? 7),
    rounds: ((props.rounds ?? []) as { start: string; options: (string | Option)[] }[]).map(
      (r): Round => ({ start: r.start, options: r.options.map((o) => (typeof o === 'string' ? { word: o } : o)) }),
    ),
  };
  const rand = seeded(cfg.seed * 37 + 11);
  const roundOptions = cfg.rounds.map((r) => shuffled(r.options, rand));

  const times = (n: number) => (n === 0 ? 'never' : n === 1 ? '1 time' : `${n} times`);
  const quote = (ws: string[]) => ws.map(showWord).join(' ');

  // ---------------- story mode
  let story = $state<string[]>([]);
  let ended = $state(false);
  let peek = $state(false);
  let stories = 0;

  const guesses = $derived(ended ? [] : topGuesses(model, story, 3, 1));
  const all = $derived(followers(model, story, 1));
  const maxCount = $derived(Math.max(1, ...all.map((g) => g.count)));
  const wordCount = $derived(story.filter((w) => w !== END).length);
  const ctx = $derived(contextUsed(model, story, 1));
  const examples = $derived(guesses[0] ? examplesOf(model, story, guesses[0].word, 1, 2) : []);

  // ---------------- guess mode
  let round = $state(0);
  let picked = $state<string | null>(null);
  let matched = 0;

  const before = $derived(cfg.rounds[round] ? tokenize(cfg.rounds[round].start).slice(0, -1) : []);
  const counts = $derived(roundOptions[round]?.map((o) => countAfter(model, before, o.word, 2)) ?? []);
  const roundMax = $derived(Math.max(1, ...counts));
  const topWord = $derived(roundOptions[round]?.[counts.indexOf(Math.max(...counts))]?.word ?? '');

  // svelte-ignore state_referenced_locally
  let message = $state({
    mood: 'talk',
    text: cfg.mode === 'guess' ? 'What word comes next? Make your guess!' : "Let's write a story! Pick a word to start.",
  });

  function add(g: Guess) {
    if (ended) return;
    sfx.pop();
    const prev = ctx.length ? `“${quote(ctx)}”` : 'the start';
    story = [...story, g.word];
    if (g.word === END) return finish(`The end! I saw a full stop after ${prev} ${times(g.count)}.`);
    if (wordCount >= cfg.maxWords) return finish('What a long story! Time for the end.');
    message = { mood: 'talk', text: `I saw “${showWord(g.word)}” after ${prev} ${times(g.count)}. What next?` };
  }

  function finish(text: string) {
    if (story.at(-1) !== END) story = [...story, END];
    ended = true;
    stories += 1;
    sfx.fanfare();
    message = { mood: 'cheer', text: `${text} We built it from word patterns I counted.` };
    oncomplete({ words: wordCount, stories });
  }

  function undo() {
    if (ended || story.length === 0) return;
    story = story.slice(0, -1);
    sfx.pop();
    message = { mood: 'talk', text: 'Okay, pick a different word!' };
  }

  function restart() {
    story = [];
    ended = false;
    sfx.pop();
    message = { mood: 'talk', text: 'A new story! Pick a word to start.' };
  }

  function guess(word: string) {
    if (picked) return;
    picked = word;
    const seen = quote(contextUsed(model, before, 2));
    const last = round === cfg.rounds.length - 1;
    if (word === topWord) {
      matched += 1;
      message = { mood: 'cheer', text: `We match! I saw “${word}” after “${seen}” ${times(Math.max(...counts))}.` };
    } else {
      message = { mood: 'think', text: `Good guess! But I saw “${topWord}” most after “${seen}”, so that is my guess.` };
    }
    if (last) {
      sfx.fanfare();
      message = { ...message, text: `${message.text} You guess with patterns too!` };
      oncomplete({ rounds: cfg.rounds.length, matched });
    } else if (word === topWord) sfx.chime();
    else sfx.pop();
  }

  function nextRound() {
    round += 1;
    picked = null;
    sfx.pop();
    message = { mood: 'talk', text: 'What word comes next this time?' };
  }
</script>

<div class="nws tier-{tier}">
  {#if cfg.mode === 'guess'}
    {#if cfg.rounds[round]}
      {#key round}
        <p class="sentence">{cfg.rounds[round].start} <span class="blank">{picked ?? '___'}</span></p>
      {/key}
      <div class="cards">
        {#each roundOptions[round] as o, i (o.word)}
          <button
            class={['word-card', { chosen: picked === o.word, top: picked && o.word === topWord }]}
            data-word={o.word}
            disabled={!!picked}
            onclick={() => guess(o.word)}
          >
            {#if o.emoji}<span class="emoji w-emoji">{o.emoji}</span>{/if}
            <span class="w-word">{o.word}</span>
            {#if picked}
              <span class="bar" aria-hidden="true"><span style="width: {(counts[i] / roundMax) * 100}%"></span></span>
              <span class="seen">{counts[i] ? `I saw it ${times(counts[i])}` : "I never saw it"}</span>
            {/if}
          </button>
        {/each}
      </div>
    {/if}
  {:else}
    <div class="story card">
      <span class="eyebrow">Our story</span>
      <p class="story-text">
        {#if story.length}{storyText(story)}{#if !ended}<span class="more"> …</span>{/if}{:else}<span class="more">Pick the first word…</span>{/if}
      </p>
    </div>

    <div class={['middle', { peeking: peek }]}>
      <div class="guesses">
        <span class="eyebrow">{ended ? 'The end!' : "Bit's top guesses for the next word"}</span>
        <div class="cards">
          {#each guesses as g (g.word)}
            <button class={['word-card', { end: g.word === END }]} data-word={g.word} data-end={g.word === END ? 'yes' : 'no'} onclick={() => add(g)}>
              <span class="w-word">{g.word === END ? '🏁 The end.' : showWord(g.word)}</span>
              <span class="bar" aria-hidden="true"><span style="width: {(g.count / maxCount) * 100}%"></span></span>
              <span class="seen">How often I saw this: {g.count}</span>
            </button>
          {/each}
          {#if ended}
            <p class="ended">⭐ {wordCount} words. What a silly story!</p>
          {/if}
        </div>
      </div>

      {#if peek && !ended}
        <aside class="peek-panel">
          <p class="peek-title">{ctx.length ? `After “${quote(ctx)}” I saw:` : 'To start a story I saw:'}</p>
          <ul class="counts">
            {#each all.slice(0, 5) as g (g.word)}
              <li>
                <span class="c-word">{g.word === END ? '(the end)' : showWord(g.word)}</span>
                <span class="c-bar"><span style="width: {(g.count / maxCount) * 100}%"></span></span>
                <span class="c-n">{g.count}</span>
              </li>
            {/each}
          </ul>
          {#if examples.length}
            <p class="from">From sentences like: <i>“{examples[0]}”</i></p>
          {/if}
        </aside>
      {/if}
    </div>
  {/if}

  <div class="say">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p class="say-text" aria-live="polite">{message.text}</p>
    {#if cfg.mode === 'guess'}
      {#if picked && round < cfg.rounds.length - 1}
        <Button class="go-on" onclick={nextRound}>Keep going ➜</Button>
      {/if}
    {:else}
      <div class="tools">
        {#if ended}
          <Button variant="sun" class="new-story" onclick={restart}>New story</Button>
        {:else}
          <Button variant="secondary" class="undo" onclick={undo} disabled={story.length === 0}>↩ Undo</Button>
          <Button variant="sun" class="end-story" onclick={() => finish('The end!')} disabled={wordCount < cfg.goal}>🏁 The end</Button>
          <Button variant="ghost" class="peek" aria-pressed={peek} onclick={() => (peek = !peek)}>👀 {peek ? 'Hide' : 'Peek'}</Button>
        {/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .nws {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 100%;
  }
  .eyebrow {
    display: block;
    margin-bottom: 6px;
  }
  .sentence {
    margin: 0;
    text-align: center;
    font-family: var(--font-display);
    font-size: var(--fs-h1);
    font-weight: var(--display-weight);
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .blank {
    display: inline-block;
    min-width: 4ch;
    padding: 0 12px;
    border-bottom: 4px dashed var(--accent);
    color: color-mix(in srgb, var(--accent) var(--text-keep), var(--text-mix));
  }
  .story {
    padding: 12px 22px;
    min-height: 96px;
  }
  .story-text {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--fs-h2);
    font-weight: var(--display-weight);
    line-height: 1.25;
  }
  .more {
    color: var(--ink-faint);
  }
  .middle {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }
  .middle.peeking {
    grid-template-columns: minmax(0, 1fr) 340px;
  }
  .cards {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 14px;
  }
  .word-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 220px;
    min-height: 140px;
    padding: 14px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast),
      background var(--dur-fast);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .word-card:hover:not(:disabled) {
    transform: translateY(-3px);
    border-color: var(--accent);
  }
  .word-card:disabled {
    cursor: default;
  }
  .word-card.end {
    border-style: dashed;
  }
  .word-card.chosen {
    border-color: var(--primary);
    box-shadow: 0 0 0 4px var(--primary-soft);
  }
  .word-card.top {
    background: color-mix(in srgb, var(--accent) 12%, var(--surface));
    border-color: var(--accent);
  }
  .w-emoji {
    font-size: 44px;
  }
  .w-word {
    font-family: var(--font-display);
    font-size: var(--fs-h3);
    font-weight: var(--display-weight);
  }
  .bar {
    width: 100%;
    height: 14px;
    border-radius: 99px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .bar span,
  .c-bar span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--accent);
    transition: width var(--dur-slow) var(--ease-out);
  }
  .seen {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .ended {
    margin: 0;
    align-self: center;
    font-family: var(--font-display);
    font-size: var(--fs-h3);
  }
  .peek-panel {
    padding: 12px 16px;
    border-radius: var(--radius);
    background: var(--surface-2);
    font-size: var(--fs-small);
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .peek-title {
    margin: 0 0 6px;
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .counts {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 2px;
    line-height: 1.3;
  }
  .counts li {
    display: grid;
    grid-template-columns: 90px 1fr 28px;
    align-items: center;
    gap: 8px;
  }
  .c-word {
    font-weight: 700;
  }
  .c-bar {
    height: 10px;
    border-radius: 99px;
    background: var(--surface);
    overflow: hidden;
  }
  .c-n {
    text-align: right;
    font-family: var(--font-mono);
  }
  .from {
    margin: 6px 0 0;
    line-height: 1.3;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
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
  .tools {
    display: flex;
    gap: 10px;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .tools {
      flex-wrap: wrap;
    }
  }
</style>
