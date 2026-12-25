<!--
  Catch the Hallucination (Lab 8). Pretend chatbot answers, each with one or two subtle
  made-up details (a fake statistic, a study or book that doesn't exist, a wrong date).
  Flag every sentence you think is made up, using the 🔎 reference shelf to check any
  sentence against a trusted source, then check your answer. Wrong tries get a hint;
  after three tries the made-up parts are shown, so no one gets stuck. After each
  answer, the side panel explains how you could check it in real life.

  props: { items: [{ question: string,
                     parts: [{ text: string,      // one sentence of the chatbot's answer
                               ref: string,       // what a trusted reference says about it
                               fake?: boolean,    // true if this sentence is made up
                               how?: string }] }] }   // for fakes: how a person could catch it
  metrics: { items, found, checked, falseFlags }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Part = { text: string; ref: string; fake?: boolean; how?: string };
  type Item = { question: string; parts: Part[] };
  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const items: Item[] = (Array.isArray(props.items) ? props.items : []).filter((i: Item) => i && Array.isArray(i.parts) && i.parts.length);

  let index = $state(0);
  let flagged = $state(new Set<number>());
  let lookup = $state<number | null>(null);
  let revealed = $state(false);
  let tries = 0;
  let found = 0;
  let checked = 0;
  let falseFlags = 0;
  let done = false;
  let message = $state({ mood: 'think', text: 'This pretend chatbot sounds confident, but some details are made up. Flag every sentence you think is invented. Use 🔎 to check.' });

  const item = $derived(items[index]);
  const fakes = $derived(item ? item.parts.map((p, i) => (p.fake ? i : -1)).filter((i) => i >= 0) : []);

  function toggle(i: number) {
    if (revealed) return;
    const next = new Set(flagged);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    flagged = next;
    sfx.pop();
  }

  function look(i: number) {
    lookup = i;
    checked += 1;
    sfx.pop();
  }

  function check() {
    if (revealed || !item) return;
    tries += 1;
    const missed = fakes.filter((i) => !flagged.has(i));
    const wrong = [...flagged].filter((i) => !item.parts[i].fake);
    if (missed.length === 0 && wrong.length === 0) {
      found += fakes.length;
      reveal(false);
      return;
    }
    falseFlags += wrong.length;
    if (tries >= 3) {
      reveal(true);
      return;
    }
    sfx.soft();
    if (wrong.length)
      message = { mood: 'think', text: `You flagged ${wrong.length === 1 ? 'a sentence that is' : `${wrong.length} sentences that are`} actually true. Try 🔎 on ${wrong.length === 1 ? 'it' : 'them'} before deciding.` };
    else
      message = {
        mood: 'think',
        text: `${missed.length === 1 ? 'One made-up detail is' : `${missed.length} made-up details are`} still hiding. Exact numbers, dates and named sources are worth checking.`,
      };
  }

  function reveal(forced: boolean) {
    revealed = true;
    lookup = fakes[0] ?? null;
    if (forced) {
      sfx.soft();
      message = { mood: 'talk', text: 'Here is what was made up. Tricky, right? That is why checking matters: these sound just as confident as the true parts.' };
    } else {
      sfx.chime();
      message = {
        mood: 'cheer',
        text: `Caught ${fakes.length === 1 ? 'it' : 'them'}! ${fakes.length === 1 ? 'That detail sounds' : 'Those details sound'} precise and confident, but ${fakes.length === 1 ? 'it was' : 'they were'} invented. See how you could check, on the right.`,
      };
    }
    if (index === items.length - 1 && !done) {
      done = true;
      sfx.fanfare();
      oncomplete({ items: items.length, found, checked, falseFlags });
    }
  }

  function next() {
    index += 1;
    flagged = new Set();
    lookup = null;
    revealed = false;
    tries = 0;
    sfx.pop();
    message = { mood: 'think', text: 'Next answer. Read it carefully: which details could you actually check?' };
  }
</script>

{#if item}
  <div class="ch tier-{tier}">
    <section class="card chat">
      <div class="top">
        <span class="chip demo">💬 A pretend chatbot, made up for practice</span>
        <span class="mono count">Answer {index + 1} of {items.length}</span>
      </div>
      <p class="q"><span class="who">Question</span>{item.question}</p>
      <div class="a">
        <span class="who bot">🤖 Chatbot</span>
        {#each item.parts as p, i (i)}
          <div class={['line', { flagged: flagged.has(i), fake: revealed && p.fake, ok: revealed && !p.fake }]}>
            <button class="claim" data-part={i} data-fake={p.fake ? 'yes' : 'no'} aria-pressed={flagged.has(i)} disabled={revealed} onclick={() => toggle(i)}>
              <span class="mark" aria-hidden="true">{revealed ? (p.fake ? '✗' : '✓') : flagged.has(i) ? '⚑' : ''}</span>
              <span class="txt">{p.text}</span>
              {#if revealed}<span class="verdict">{p.fake ? 'Made up' : 'True'}</span>{/if}
            </button>
            <button class={['lens', { on: lookup === i }]} aria-label="Check sentence {i + 1} in the reference shelf" onclick={() => look(i)}>🔎</button>
          </div>
        {/each}
      </div>
      <div class="actions">
        {#if !revealed}
          <Button class="check-answer" onclick={check}>Check my answer</Button>
          <span class="tiny">Flagged: <span class="mono">{flagged.size}</span> · tap a sentence to flag it</span>
        {:else if index < items.length - 1}
          <Button class="next-answer" onclick={next}>Next answer ➜</Button>
        {/if}
      </div>
    </section>

    <section class="side">
      <div class="card shelf">
        <p class="eyebrow">📚 Reference shelf</p>
        {#if lookup !== null}
          <p class="quote">“{item.parts[lookup].text}”</p>
          <p class="refs"><b>A trusted source says:</b> {item.parts[lookup].ref}</p>
          {#if revealed && item.parts[lookup].fake && item.parts[lookup].how}
            <p class="how"><b>How you could catch it:</b> {item.parts[lookup].how}</p>
          {/if}
          {#if revealed && fakes.length > 1}
            <div class="others">
              {#each fakes as f (f)}
                <button class={['fk', { on: lookup === f }]} onclick={() => (lookup = f)}>Made-up part {fakes.indexOf(f) + 1}</button>
              {/each}
            </div>
          {/if}
        {:else}
          <p class="tiny">Press 🔎 next to any sentence to see what a trusted reference says about it.</p>
          <ul class="tips">
            <li>Be extra careful with exact numbers, dates, quotes and named studies.</li>
            <li>Look the claim up in a trusted source, like an encyclopedia or a textbook.</li>
            <li>Check that a cited study or book really exists.</li>
          </ul>
        {/if}
      </div>
      <div class="say">
        <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
        <p class="say-text" aria-live="polite">{message.text}</p>
      </div>
    </section>
  </div>
{:else}
  <p>No answers to check.</p>
{/if}

<style>
  .ch {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .chat {
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .demo {
    background: var(--sun-soft);
    color: var(--amber-ink);
  }
  .count {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .who {
    display: block;
    font-size: 12px;
    font-family: var(--font-mono);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--ink-soft);
    margin-bottom: 2px;
  }
  .q {
    margin: 0;
    align-self: flex-end;
    max-width: 85%;
    padding: 8px 14px;
    border-radius: var(--radius) var(--radius) 4px var(--radius);
    background: var(--primary-soft);
    font-size: var(--fs-small);
  }
  .a {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 10px;
    border-radius: 4px var(--radius) var(--radius) var(--radius);
    background: var(--surface-2);
  }
  .line {
    display: flex;
    gap: 4px;
    align-items: stretch;
  }
  .claim {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    border: 2px solid transparent;
    background: var(--surface);
    color: var(--ink);
    text-align: left;
    cursor: pointer;
    font-size: var(--fs-small);
    line-height: 1.35;
  }
  .claim:disabled {
    cursor: default;
  }
  .mark {
    width: 16px;
    flex: none;
    font-weight: 700;
  }
  .txt {
    flex: 1;
  }
  .line.flagged .claim {
    border-color: var(--coral);
    background: color-mix(in srgb, var(--coral) 12%, var(--surface));
  }
  .line.fake .claim {
    border-color: var(--rose);
    background: color-mix(in srgb, var(--rose) 14%, var(--surface));
  }
  .line.ok .claim {
    border-color: color-mix(in srgb, var(--mint) 60%, var(--line));
  }
  .verdict {
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }
  .lens,
  .fk {
    min-width: 44px;
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    cursor: pointer;
    font-family: var(--font-emoji);
  }
  .lens.on,
  .fk.on {
    border-color: var(--primary);
    box-shadow: 0 0 0 2px var(--primary);
  }
  .fk {
    font-family: var(--font-body);
    font-size: var(--fs-tiny);
    color: var(--ink);
    padding: 0 10px;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 44px;
  }
  .tiny {
    margin: 0;
    font-size: 13px;
    color: var(--ink-soft);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .shelf {
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-height: 220px;
  }
  .eyebrow {
    margin: 0;
  }
  .quote {
    margin: 0;
    font-style: italic;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .refs,
  .how {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.4;
  }
  .how {
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: var(--mint-soft);
    color: var(--ink);
  }
  .others {
    display: flex;
    gap: 6px;
  }
  .tips {
    margin: 0;
    padding-left: 18px;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    display: grid;
    gap: 4px;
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
    .top {
      flex-wrap: wrap;
    }
    .demo {
      max-width: 100%;
      white-space: normal;
    }
  }
</style>
