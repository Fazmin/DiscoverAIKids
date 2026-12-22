<!--
  Spot the Fib (World 7). A pretend chatbot answers a child's question with a few
  facts. One of them is made up, but it sounds just as sure as the true ones. The
  child taps the fib; Bit explains what is really true and reminds them to check facts
  with a book or a grown-up. Tapping a true fact gets a kind "that one is true!" and
  another try.

  props: { rounds: [{ ask, askEmoji?, answers: [{ text, fib?: true, why }] }], seed?: number }
         why: for a true fact, why it is true; for the fib, what is really true
  metrics: { found, mistakes }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { sfx } from '$lib/sound';
  import { seeded, shuffled, type ActivityProps } from './types';

  type Answer = { text: string; fib?: boolean; why?: string };
  type Round = { ask: string; askEmoji?: string; answers: Answer[] };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const cfg = { rounds: (props.rounds ?? []) as Round[], seed: Number(props.seed ?? 9) };
  const rand = seeded(cfg.seed * 53 + 1);
  const answers = cfg.rounds.map((r) => shuffled(r.answers, rand));

  let round = $state(0);
  let found = $state(false);
  let checked = $state<number[]>([]); // true facts the child already tapped
  let shaking = $state<number | null>(null);
  let finished = $state(false);
  let message = $state({ mood: 'talk', text: 'One answer is made up. Can you spot the fib?' });
  let mistakes = 0;

  const r = $derived(cfg.rounds[round]);

  function pick(i: number) {
    if (found || !r) return;
    const a = answers[round][i];
    if (!a.fib) {
      mistakes += 1;
      if (!checked.includes(i)) checked = [...checked, i];
      shaking = i;
      setTimeout(() => (shaking = null), 450);
      sfx.soft();
      message = { mood: 'think', text: ['That one is true!', a.why, 'Look for the made-up one.'].filter(Boolean).join(' ') };
      return;
    }
    found = true;
    const last = round === cfg.rounds.length - 1;
    if (last) {
      finished = true;
      sfx.fanfare();
      oncomplete({ found: cfg.rounds.length, mistakes });
    } else sfx.chime();
    message = { mood: 'cheer', text: ['You found the fib!', a.why].filter(Boolean).join(' ') };
  }

  function nextRound() {
    round += 1;
    found = false;
    checked = [];
    sfx.pop();
    message = { mood: 'talk', text: 'Here is a new question. Which answer is made up?' };
  }
</script>

<div class="fib tier-{tier}">
  <section class="chat card" aria-label="Pretend chatbot">
    <header class="chat-head">
      <span class="emoji">💬</span> Pretend chatbot
      <span class="count">{round + 1} of {cfg.rounds.length}</span>
    </header>
    {#if r}
      {#key round}
        <div class="row me">
          <p class="bubble ask">{r.ask}</p>
          <span class="emoji who" aria-hidden="true">{r.askEmoji ?? '🧒'}</span>
        </div>
        <div class="row bot">
          <span class="emoji who" aria-hidden="true">🤖</span>
          <div class="answers">
            {#each answers[round] as a, i (a.text)}
              <button
                class={['answer', { shake: shaking === i, ok: checked.includes(i), caught: found && a.fib }]}
                data-fib={a.fib ? 'yes' : 'no'}
                onclick={() => pick(i)}
                disabled={found}
              >
                <span class="a-text">{a.text}</span>
                {#if found && a.fib}<span class="tag fib-tag">🤥 Made up!</span>{:else if checked.includes(i) || found}<span class="tag true-tag">✓ True</span>{/if}
              </button>
            {/each}
          </div>
        </div>
      {/key}
    {/if}
  </section>

  <section class="side">
    <Bit size={tier === 1 ? 110 : 84} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p class="say-text" aria-live="polite">{message.text}</p>
    {#if found}
      <p class="check chip">📚 Check facts in a book or with a grown-up!</p>
      {#if !finished}
        <Button class="go-on" onclick={nextRound}>Keep going ➜</Button>
      {/if}
    {/if}
  </section>
</div>

<style>
  .fib {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 22px;
    align-items: start;
  }
  .chat {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 16px 20px 20px;
  }
  .chat-head {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 10px;
    border-bottom: 2px solid var(--edge-soft);
    font-family: var(--font-heading);
    font-weight: 600;
    color: var(--ink-soft);
  }
  .count {
    margin-left: auto;
    font-size: var(--fs-small);
    font-weight: 500;
  }
  .row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .row.me {
    justify-content: flex-end;
  }
  .who {
    font-size: 44px;
  }
  .bubble {
    margin: 0;
    padding: 12px 20px;
    border-radius: var(--radius-lg);
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .ask {
    background: var(--primary);
    color: var(--primary-ink);
    border-bottom-right-radius: 6px;
  }
  .answers {
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: 1;
  }
  .answer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 68px;
    padding: 10px 18px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-lg);
    border-top-left-radius: 6px;
    background: var(--surface-2);
    color: var(--ink);
    text-align: left;
    font-size: var(--fs-body);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast),
      background var(--dur-fast);
  }
  .answer:hover:not(:disabled) {
    transform: translateX(4px);
    border-color: var(--accent);
  }
  .answer:disabled {
    cursor: default;
  }
  .answer.shake {
    animation: wiggle 0.45s ease;
  }
  .answer.ok {
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .answer.caught {
    border-color: var(--rose);
    background: var(--rose-soft);
  }
  .tag {
    flex: none;
    padding: 4px 12px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-family: var(--font-heading);
    font-size: var(--fs-small);
    font-weight: 600;
  }
  .side {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding-top: 10px;
    text-align: center;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
  }
  .check {
    white-space: normal;
    text-align: center;
    background: var(--sun-soft);
    color: var(--ink);
  }
  .tier-2 .say-text,
  .tier-2 .bubble {
    font-family: var(--font-body);
  }
</style>
