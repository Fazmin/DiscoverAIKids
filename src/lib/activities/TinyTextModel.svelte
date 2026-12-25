<!--
  Tiny Text Model (Lab 8). A word-pattern (n-gram) language model trained on a small,
  kid-safe set of sentences. Type a prompt and see it split into tokens (with their ID
  numbers); see the model's next-token probabilities as bars; move the temperature
  slider and watch the bars reshape; generate text one token at a time, or click a bar
  to choose the next token yourself. It looks back 1 or 2 words, where real models look
  back thousands of tokens.

  In finetune mode, extra "fine-tuning" text can be added on top of the built-in
  sentences: style packs, or the child's own writing. Typed text stays in memory in
  this activity only and is never saved.

  props: { mode?: 'predict' | 'finetune', prompt?: string, order?: 1 | 2 }
  metrics: predict  { generated, lowTemp, highTemp, tokens, picked }
           finetune { generated, packs, ownText, tokens }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { BASE_TEXT, END, PACKS, PACK_KEYS, buildModel, isCopied, joinTokens, nextOptions, sample, sentencesOf, tokenise, type PackKey } from '$lib/sims/textmodel';
  import { rng } from '$lib/sims/random';
  import { sfx } from '$lib/sound';
  import { reducedMotion } from './parts/motion';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const mode: 'predict' | 'finetune' = props.mode === 'finetune' ? 'finetune' : 'predict';
  // svelte-ignore state_referenced_locally
  const startPrompt = typeof props.prompt === 'string' ? props.prompt : mode === 'finetune' ? 'the' : 'the moon';

  // svelte-ignore state_referenced_locally
  const startOrder: 1 | 2 = props.order === 2 ? 2 : 1;
  const base = buildModel();

  let order = $state<1 | 2>(startOrder);
  let T = $state(1);
  let packs = $state(new Set<PackKey>());
  let own = $state('');
  let ownUsed = $state<string[]>([]);
  let tm = $state(base);
  let promptText = $state(startPrompt);
  let tokens = $state<{ text: string; gen: boolean }[]>(tokenise(base, startPrompt).map((t) => ({ text: t.text, gen: false })));
  let history = $state<{ text: string; T: number; isNew: boolean }[]>([]);
  let running = $state(false);
  let generated = 0;
  let total = 0;
  let picked = 0;
  let low = 0;
  let high = 0;
  let trainedExtra = $state(false);
  let genAfterTrain = 0;
  let seed = 11;
  let done = false;
  let message = $state({
    mood: 'talk',
    text:
      mode === 'finetune'
        ? 'This model was “pre-trained” on the built-in sentences. Look at its guesses after “the”, then add some fine-tuning text and look again.'
        : 'The bars show what the model thinks comes next. Try generating at a low temperature, then at a high one.',
  });

  const ids = $derived(tm.ids);
  /** The words since the last full stop: what the model looks at. */
  const sentence = $derived.by(() => {
    const words = tokens.map((t) => t.text);
    const last = words.lastIndexOf(END);
    return words.slice(last + 1);
  });
  const context = $derived(sentence.slice(-order));
  const options = $derived(nextOptions(tm, sentence, T, order));
  const shownOpts = $derived(options.slice(0, 6));
  const restP = $derived(options.slice(6).reduce((a, o) => a + o.p, 0));
  const unknown = $derived(sentence.length > 0 && options.length === 0 ? sentence[sentence.length - 1] : null);

  function retrain() {
    const extra = [...[...packs].flatMap((k) => PACKS[k].text), ...ownUsed];
    tm = buildModel(extra);
    trainedExtra = extra.length > 0;
  }

  function togglePack(k: PackKey) {
    const next = new Set(packs);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    packs = next;
    retrain();
    sfx.pop();
    message = { mood: 'think', text: next.has(k) ? `Added the ${PACKS[k].name} (${PACKS[k].text.length} sentences). Watch how the bars change.` : `Removed the ${PACKS[k].name}.` };
  }

  function trainOwn() {
    const s = sentencesOf(own);
    if (s.join(' ').split(/\s+/).length < 3) {
      message = { mood: 'think', text: 'Write at least a sentence or two first. Make something up: a story, a recipe, a weather report.' };
      return;
    }
    ownUsed = s;
    retrain();
    sfx.chime();
    message = { mood: 'cheer', text: `Trained on your ${s.length} sentence${s.length === 1 ? '' : 's'} too. It is kept in memory only, and gone when you leave this step.` };
  }

  function setPrompt(v: string) {
    promptText = v;
    tokens = tokenise(tm, v).map((t) => ({ text: t.text, gen: false }));
  }

  function append(word: string, byHand = false) {
    tokens = [...tokens, { text: word, gen: true }];
    total += 1;
    if (byHand) {
      picked += 1;
      sfx.pop();
    }
  }

  function finishIfDone() {
    if (done) return;
    if (mode === 'predict' && low && high && generated >= 2) {
      done = true;
      sfx.fanfare();
      oncomplete({ generated, lowTemp: low, highTemp: high, tokens: total, picked });
    }
    if (mode === 'finetune' && trainedExtra && genAfterTrain > 0) {
      done = true;
      sfx.fanfare();
      oncomplete({ generated, packs: packs.size, ownText: ownUsed.length ? 1 : 0, tokens: total });
    }
  }

  async function generate() {
    if (running) return;
    // After a full stop, a new sentence begins.
    running = true;
    const rand = rng(seed++);
    const quick = reducedMotion();
    let n = 0;
    const startLen = tokens.length;
    for (; n < 14; n++) {
      const pick = sample(nextOptions(tm, sentence, T, order), rand);
      if (!pick) break;
      append(pick.word);
      if (!quick) await new Promise((r) => setTimeout(r, 110));
      if (pick.word === END) break;
    }
    running = false;
    if (n === 0) {
      message = unknown
        ? { mood: 'oops', text: `The model never saw “${unknown}” in its training text, so it has no idea what comes next. Real models split rare words into smaller known pieces.` }
        : { mood: 'think', text: 'Nothing to add here. Try clearing the text.' };
      return;
    }
    generated += 1;
    if (trainedExtra) genAfterTrain += 1;
    if (T <= 0.5) low = 1;
    if (T >= 1.5) high = 1;
    const words = tokens.map((t) => t.text);
    const s = words.slice(words.lastIndexOf(END, words.length - 2) + 1);
    const isNew = !isCopied(tm, s);
    history = [{ text: joinTokens(tokens.slice(Math.max(0, startLen - 6)).map((t) => t.text)), T, isNew }, ...history].slice(0, 2);
    sfx.chime();
    if (mode === 'predict') {
      const tip = !low ? 'Now try a low temperature (0.5 or less).' : !high ? 'Now try a high temperature (1.5 or more).' : 'Compare: low temperatures repeat the most common pattern; high ones pick unlikely words more often.';
      message = {
        mood: 'talk',
        text: `${isNew ? 'A sentence that is not in the training text: the model stitched patterns together. It can sound right and still be false.' : 'This sentence is copied from the training text.'} ${tip}`,
      };
    } else {
      message = { mood: 'talk', text: trainedExtra ? 'The extra text changed the counts, so the model now leans towards its style. That is the idea behind fine-tuning.' : 'Now add some fine-tuning text and generate again.' };
    }
    finishIfDone();
  }

  function clearText() {
    setPrompt('');
    promptText = '';
    sfx.pop();
  }

  const pct = (p: number) => (p >= 0.995 ? '100%' : p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`);
  const show = (w: string) => (w === 'i' ? 'I' : w);
</script>

{#snippet bit()}
  <div class="say">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p class="say-text" aria-live="polite">{message.text}</p>
  </div>
{/snippet}

<div class="ttm tier-{tier}" data-mode={mode}>
  <section class="left">
    <div class="card controls">
      <div class="row1">
        <input class="prompt" type="text" value={promptText} maxlength="80" spellcheck="false" autocomplete="off" aria-label="Prompt" placeholder="Type a prompt" oninput={(e) => setPrompt(e.currentTarget.value)} />
        <div class="look" role="radiogroup" aria-label="How many words the model looks back">
          {#each [1, 2] as o (o)}
            <button class={['seg', { on: order === o }]} role="radio" aria-checked={order === o} data-order={o} onclick={() => ((order = o as 1 | 2), sfx.pop())}>Looks back {o}</button>
          {/each}
        </div>
      </div>
      <label class="temp">
        <span class="tl">Temperature <b class="mono">{T.toFixed(1)}</b></span>
        <input type="range" min="0.1" max="2" step="0.1" value={T} aria-label="Temperature" oninput={(e) => (T = Number(e.currentTarget.value))} />
      </label>
      <p class="ends"><span>0.1 predictable</span><span>1.0 as counted</span><span>surprising 2.0</span></p>
    </div>

    <div class="card textcard">
      <p class="eyebrow">Tokens · ID below (? = unseen)</p>
      <div class="tokens" aria-live="polite">
        {#each tokens as t, i (i)}
          <span class={['tok', { gen: t.gen, unk: !ids.has(t.text) }]}>
            <span class="tw">{show(t.text)}</span>
            <span class="mono tid">{ids.get(t.text) ?? '?'}</span>
          </span>
        {/each}
        {#if tokens.length === 0}<span class="tiny">Type a prompt, or just press Generate.</span>{/if}
      </div>
      <div class="btns">
        <Button class="generate" disabled={running} onclick={generate}>Generate ▶</Button>
        <Button variant="secondary" class="clear" disabled={running} onclick={clearText}>Clear</Button>
      </div>
      {#if mode === 'predict'}
        {#each history as h, i (i)}
          <p class="hist"><span class="mono">T={h.T.toFixed(1)}</span> …{h.text} <span class={['tag', h.isNew ? 'new' : 'copy']}>{h.isNew ? 'new sentence' : 'copied'}</span></p>
        {/each}
      {/if}
    </div>

    {#if mode === 'finetune'}
      <div class="card data">
        <p class="eyebrow">Training data · {tm.sentences} sentences · {tm.pairs} word pairs</p>
        <div class="packs">
          <span class="pack base"><span aria-hidden="true">✓</span> Built-in {BASE_TEXT.length}</span>
          {#each PACK_KEYS as k (k)}
            <button class={['pack', { on: packs.has(k) }]} aria-pressed={packs.has(k)} data-pack={k} onclick={() => togglePack(k)}>
              <span class="emoji">{PACKS[k].emoji}</span> {PACKS[k].name}
            </button>
          {/each}
        </div>
        <div class="own">
          <textarea bind:value={own} rows="1" maxlength="600" aria-label="Your own training text" placeholder="Or write made-up sentences of your own…"></textarea>
          <Button variant="secondary" class="train-own" onclick={trainOwn}>Train on it</Button>
        </div>
        <p class="tiny">🔒 Kept in this activity only, never saved. Don't type personal information.</p>
      </div>
    {/if}
    {#if mode === 'predict'}{@render bit()}{/if}
  </section>

  <section class="right">
    <div class="card probs">
      <p class="eyebrow">Next-token probabilities</p>
      <p class="ctx">
        {#if context.length}
          After <b>“{context.map(show).join(' ')}”</b> ({order === 2 && sentence.length >= 2 ? 'last 2 words' : 'last word'})
        {:else}
          At the start of a sentence
        {/if}
      </p>
      {#if unknown}
        <p class="unk-note">“{unknown}” never appeared in training, so there are no counts to use.</p>
      {:else}
        <div class="bars" role="group" aria-label="Choose the next token yourself">
          {#each shownOpts as o (o.word)}
            <button class="bar" data-word={o.word} disabled={running} onclick={() => append(o.word, true)}>
              <span class="bw">{o.word === END ? '. (end)' : show(o.word)}</span>
              <span class="track"><span class="fill" style="width: {o.p * 100}%"></span></span>
              <span class="mono bp">{pct(o.p)}</span>
              <span class="mono bc" aria-hidden="true">×{o.count}</span>
              <span class="visually-hidden">, seen {o.count} {o.count === 1 ? 'time' : 'times'}</span>
            </button>
          {/each}
          {#if options.length > 6}
            <p class="more mono">+{options.length - 6} more tokens · {pct(restP)} together</p>
          {/if}
        </div>
      {/if}
      <p class="tiny">p ∝ count<sup>1/T</sup>. Click a bar to choose the next token yourself.</p>
    </div>
    {#if mode === 'finetune'}{@render bit()}{/if}
  </section>
</div>

<style>
  .ttm {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .left,
  .right {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .eyebrow {
    margin: 0;
  }
  .card {
    padding: 10px 14px;
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .row1 {
    display: flex;
    gap: 8px;
  }
  .prompt,
  textarea {
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    flex: 1;
    min-width: 0;
  }
  textarea {
    padding: 10px 12px;
    resize: none;
  }
  .look {
    display: flex;
    gap: 4px;
  }
  .seg,
  .pack {
    min-height: 44px;
    padding: 0 10px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-tiny);
    white-space: nowrap;
  }
  .seg.on,
  .pack.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .temp {
    display: grid;
    grid-template-columns: 150px 1fr;
    align-items: center;
    gap: 8px;
  }
  .tl {
    font-size: var(--fs-small);
  }
  input[type='range'] {
    width: 100%;
    height: 44px;
    accent-color: var(--primary);
  }
  .ends {
    margin: -6px 0 0 158px;
    display: flex;
    justify-content: space-between;
    font-family: var(--font-mono);
    font-size: 11.5px;
    color: var(--ink-soft);
  }
  .textcard {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .tokens {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    min-height: 52px;
    max-height: 116px;
    overflow-y: auto;
    align-content: flex-start;
  }
  .tok {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    padding: 3px 8px;
    border-radius: 8px;
    background: var(--surface-2);
    border: var(--w-thin) solid var(--edge-quiet);
    animation: pop-in var(--dur-fast) var(--ease-out) both;
  }
  .tok.gen {
    background: color-mix(in srgb, var(--accent) 16%, var(--surface));
    border-color: color-mix(in srgb, var(--accent) 50%, var(--line));
  }
  .tok.unk {
    border-style: dashed;
    border-color: var(--rose);
  }
  .tw {
    font-size: var(--fs-small);
  }
  .tid {
    font-size: 11px;
    color: var(--ink-soft);
  }
  .btns {
    display: flex;
    gap: 8px;
  }
  .hist {
    margin: 0;
    font-size: 13px;
    color: var(--ink-soft);
  }
  .tag {
    font-size: 11.5px;
    padding: 1px 8px;
    border-radius: var(--radius-pill);
    white-space: nowrap;
  }
  .tag.new {
    background: var(--sun-soft);
    color: var(--amber-ink);
  }
  .tag.copy {
    background: var(--surface-2);
    color: var(--ink-soft);
  }
  .data {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .packs {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .pack.base {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: default;
    background: var(--surface-2);
  }
  .own {
    display: flex;
    gap: 8px;
    align-items: stretch;
  }
  .probs {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .ctx {
    margin: 0;
    font-size: var(--fs-small);
  }
  .bars {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .bar {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) 44px 36px;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 8px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: none;
    color: var(--ink);
    cursor: pointer;
    text-align: left;
    font-size: var(--fs-small);
  }
  .bar:hover:not(:disabled) {
    border-color: var(--line);
    background: var(--surface-2);
  }
  .bw {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .track {
    height: 14px;
    border-radius: 7px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    background: var(--accent);
    transition: width var(--dur) var(--ease-out);
  }
  .bp {
    text-align: right;
    font-size: 13px;
  }
  .bc {
    font-size: 12px;
    color: var(--ink-soft);
  }
  .more,
  .unk-note {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-soft);
  }
  .tiny {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-soft);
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

  /* Phones. */
  @media (max-width: 640px) {
    .temp {
      grid-template-columns: minmax(0, 1fr);
    }
    .bar {
      grid-template-columns: 72px minmax(0, 1fr) 40px 32px;
    }
    .packs {
      flex-wrap: wrap;
    }
    .ends {
      margin: 0;
      font-size: 10.5px;
    }
  }
</style>
