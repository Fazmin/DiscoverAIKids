<!--
  One question, any kind (choice · truefalse · multi · order · sort), used in quizzes and
  lesson checkpoints. Rust grades every try: a first miss gets a hint, a second shows the
  answer with an explanation. No timers, no penalties.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { Answer, CheckResult, QuestionView } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Burst from '$lib/components/Burst.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import { say } from '$lib/narration.svelte';
  import { LINES } from '$lib/voice';
  import { sfx } from '$lib/sound';

  type Props = {
    question: QuestionView;
    tier: number;
    check: (answer: Answer, attempt: number) => Promise<CheckResult>;
    onresolved?: (r: { firstTry: boolean; result: CheckResult }) => void;
    onnext?: () => void;
    nextLabel?: string;
    avatarColor?: string;
    /** Reads the question aloud when it appears, and the feedback after each answer. */
    autoRead?: boolean;
    /** Reads only the feedback (a lesson's checkpoint, where the step already reads the question). */
    readFeedback?: boolean;
  };
  let { question, tier, check, onresolved, onnext, nextLabel = 'Next', avatarColor = '#5B5BD6', autoRead = false, readFeedback = false }: Props = $props();

  const body = $derived(question.body);
  const letters = 'ABCDEFGH';

  let attempt = $state(0);
  let result = $state<CheckResult | null>(null);
  let busy = $state(false);

  let choice = $state<number | null>(null);
  let tf = $state<boolean | null>(null);
  let multi = $state<number[]>([]);
  let order = $state<number[]>([]);
  let placements = $state<Record<number, number>>({});
  let selectedItem = $state<number | null>(null);
  let wrongChoices = $state<number[]>([]);
  let wrongTf = $state<boolean | null>(null);

  const resolved = $derived(result?.outcome === 'correct' || result?.outcome === 'revealed');
  const revealed = $derived(result?.outcome === 'revealed' ? result.correctAnswer : null);

  const ready = $derived.by(() => {
    switch (body.kind) {
      case 'choice': return choice !== null;
      case 'truefalse': return tf !== null;
      case 'multi': return multi.length === body.pick;
      case 'order': return order.length === body.items.length;
      case 'sort': return Object.keys(placements).length === body.items.length;
    }
  });

  const rightChoice = $derived.by(() => {
    if (body.kind !== 'choice' && body.kind !== 'truefalse') return null;
    if (result?.outcome === 'correct') return body.kind === 'choice' ? choice : tf;
    if (revealed?.kind === 'choice') return revealed.index;
    if (revealed?.kind === 'truefalse') return revealed.value;
    return null;
  });

  function current(): Answer {
    switch (body.kind) {
      case 'choice': return { kind: 'choice', index: choice ?? 0 };
      case 'truefalse': return { kind: 'truefalse', value: tf ?? false };
      case 'multi': return { kind: 'multi', indices: multi };
      case 'order': return { kind: 'order', order };
      case 'sort': {
        const n = body.items.length;
        return { kind: 'sort', placements: Array.from({ length: n }, (_, id) => placements[id] ?? 0) };
      }
    }
  }

  async function submit() {
    if (!ready || busy || resolved) return;
    busy = true;
    attempt += 1;
    try {
      const r = await check(current(), attempt);
      result = r;
      // With read-aloud on, children hear how they did and the hint or explanation, so a
      // question works without reading.
      const said = r.hint ?? r.explain;
      if (autoRead || readFeedback) {
        const opener = r.outcome === 'correct' ? correctLine : r.outcome === 'tryAgain' ? LINES.feedbackTryAgain : LINES.feedbackRevealed;
        say(tier === 1 ? [opener, said ?? ''] : [said ?? ''], { id: `fb-${question.id}`, tier });
      }
      if (r.outcome === 'correct') {
        sfx.chime();
      } else {
        sfx.soft();
      }
      if (r.outcome === 'tryAgain') {
        if (body.kind === 'choice' && choice !== null) {
          wrongChoices = [...wrongChoices, choice];
          choice = null;
        }
        if (body.kind === 'truefalse') {
          wrongTf = tf;
          tf = null;
        }
      }
      if (r.outcome === 'revealed' && r.correctAnswer) {
        const a = r.correctAnswer;
        if (a.kind === 'order') order = [...a.order];
        if (a.kind === 'sort') placements = Object.fromEntries(a.placements.map((bin, id) => [id, bin]));
        if (a.kind === 'multi') multi = [...a.indices];
      }
      if (r.outcome !== 'tryAgain') onresolved?.({ firstTry: attempt === 1 && r.outcome === 'correct', result: r });
    } finally {
      busy = false;
    }
  }

  function toggleMulti(i: number) {
    if (resolved || body.kind !== 'multi') return;
    if (multi.includes(i)) multi = multi.filter((x) => x !== i);
    else if (multi.length < body.pick) multi = [...multi, i];
    else multi = [...multi.slice(1), i];
    sfx.pop();
  }

  function addToOrder(id: number) {
    if (resolved || order.includes(id)) return;
    order = [...order, id];
    sfx.pop();
  }

  function removeFromOrder(pos: number) {
    if (resolved) return;
    order = order.filter((_, i) => i !== pos);
  }

  function selectSortItem(id: number) {
    if (resolved) return;
    selectedItem = selectedItem === id ? null : id;
    sfx.pop();
  }

  function putInBin(bin: number) {
    if (resolved || selectedItem === null) return;
    placements = { ...placements, [selectedItem]: bin };
    selectedItem = null;
    sfx.pop();
  }

  function unplace(id: number) {
    if (resolved) return;
    const next = { ...placements };
    delete next[id];
    placements = next;
  }

  // The same words are shown and spoken (they're recorded in src/lib/voice/lines.json).
  const correctLine = $derived(LINES.feedbackCorrect[question.id.length % LINES.feedbackCorrect.length]);
  const feedbackTitle = $derived.by(() => {
    if (!result) return '';
    if (result.outcome === 'correct') return tier === 1 ? correctLine : 'Correct';
    if (result.outcome === 'tryAgain') return tier === 1 ? LINES.feedbackTryAgain : 'Not quite. Here’s a hint:';
    return tier === 1 ? LINES.feedbackRevealed : 'Here’s the answer';
  });

  onMount(() => {
    // Waits for anything still being read (e.g. the last explanation), so nothing is cut off.
    if (autoRead) say(question.prompt, { id: `q-${question.id}`, tier, after: true });
  });

  const itemText = (id: number) => (body.kind === 'order' || body.kind === 'sort' ? body.items.find((i) => i.id === id) : undefined);
</script>

<div class="qcard tier-{tier}">
  <div class="prompt-row">
    {#if question.picture}<span class="picture emoji" aria-hidden="true">{question.picture}</span>{/if}
    <h2 class="prompt">{question.prompt}</h2>
    <NarrateButton text={question.prompt} id="q-{question.id}" label={false} />
  </div>

  {#if body.kind === 'choice'}
    <div class={['options', { pics: tier === 1 }]} role="radiogroup" aria-label="Answers">
      {#each body.options as o, i}
        <button
          class={['option', { sel: choice === i, right: rightChoice === i, wrong: wrongChoices.includes(i) && rightChoice !== i }]}
          role="radio"
          aria-checked={choice === i}
          disabled={resolved || wrongChoices.includes(i)}
          onclick={() => { choice = i; sfx.pop(); }}
        >
          {#if tier === 1 && o.emoji}<span class="o-emoji emoji">{o.emoji}</span>{/if}
          {#if tier === 2}<span class="letter mono">{letters[i]}</span>{/if}
          <span class="o-text">{#if tier === 2 && o.emoji}<span class="emoji">{o.emoji}</span> {/if}{o.text}</span>
          {#if rightChoice === i}<span class="mark"><Icon name="check" size={20} /></span>{/if}
        </button>
      {/each}
    </div>
  {:else if body.kind === 'truefalse'}
    <div class="options tf" role="radiogroup" aria-label="True or false">
      {#each [true, false] as v}
        <button
          class={['option tf-btn', { sel: tf === v, right: rightChoice === v, wrong: wrongTf === v && rightChoice !== v }]}
          role="radio"
          aria-checked={tf === v}
          disabled={resolved || wrongTf === v}
          onclick={() => { tf = v; sfx.pop(); }}
        >
          <span class="o-emoji emoji">{v ? '👍' : '👎'}</span>
          <span class="o-text">{v ? (tier === 1 ? 'Yes, true!' : 'True') : tier === 1 ? 'No, false!' : 'False'}</span>
        </button>
      {/each}
    </div>
  {:else if body.kind === 'multi'}
    <p class="instruction">Choose {body.pick}.</p>
    <div class={['options', { pics: tier === 1 }]}>
      {#each body.options as o, i}
        <button class={['option', { sel: multi.includes(i), right: resolved && multi.includes(i) }]} aria-pressed={multi.includes(i)} disabled={resolved} onclick={() => toggleMulti(i)}>
          <span class="box" aria-hidden="true">{#if multi.includes(i)}<Icon name="check" size={18} />{/if}</span>
          <span class="o-text">{#if o.emoji}<span class="emoji">{o.emoji}</span> {/if}{o.text}</span>
        </button>
      {/each}
    </div>
  {:else if body.kind === 'order'}
    <p class="instruction">{tier === 1 ? 'Tap them in order, first to last.' : 'Tap the items in order (first → last). Tap a placed item to remove it.'}</p>
    <ol class="slots">
      {#each body.items as _, pos}
        {const id = $derived(order[pos])}
        <li class={['slot', { filled: id !== undefined, right: resolved }]}>
          <span class="n">{pos + 1}</span>
          {#if id !== undefined}
            <button class="chip-btn" disabled={resolved} onclick={() => removeFromOrder(pos)}>
              {#if itemText(id)?.emoji}<span class="emoji">{itemText(id)?.emoji}</span>{/if}
              {itemText(id)?.text}
            </button>
          {/if}
        </li>
      {/each}
    </ol>
    <div class="pool">
      {#each body.items.filter((i) => !order.includes(i.id)) as it (it.id)}
        <button class="chip-btn big" onclick={() => addToOrder(it.id)}>{#if it.emoji}<span class="emoji">{it.emoji}</span>{/if} {it.text}</button>
      {/each}
    </div>
  {:else if body.kind === 'sort'}
    <p class="instruction">{tier === 1 ? 'Tap a card, then tap a basket.' : 'Select an item, then choose where it belongs.'}</p>
    <div class="pool">
      {#each body.items.filter((i) => placements[i.id] === undefined) as it (it.id)}
        <button class={['chip-btn big', { sel: selectedItem === it.id }]} aria-pressed={selectedItem === it.id} onclick={() => selectSortItem(it.id)}>
          {#if it.emoji}<span class="emoji">{it.emoji}</span>{/if} {it.text}
        </button>
      {/each}
    </div>
    <div class="bins" style="--n: {body.bins.length}">
      {#each body.bins as b, bi}
        <div class={['bin', { armed: selectedItem !== null }]}>
          <button class="bin-target" disabled={resolved} onclick={() => putInBin(bi)}>
            {#if b.emoji}<span class="emoji bin-emoji">{b.emoji}</span>{/if}
            <span>{b.text}</span>
          </button>
          <div class="bin-items">
            {#each body.items.filter((i) => placements[i.id] === bi) as it (it.id)}
              <button class={['chip-btn small', { right: resolved }]} disabled={resolved} onclick={() => unplace(it.id)}>
                {#if it.emoji}<span class="emoji">{it.emoji}</span>{/if} {it.text}
              </button>
            {/each}
          </div>
        </div>
      {/each}
    </div>
  {/if}

  {#if !resolved}
    <div class="check-row">
      <Button size="lg" onclick={submit} disabled={!ready || busy}>Check my answer</Button>
    </div>
  {/if}

  {#if result}
    <div class="feedback {result.outcome}" role="status" aria-live="polite">
      {#if tier === 1}
        <Bit size={74} mood={result.outcome === 'correct' ? 'cheer' : 'think'} color={avatarColor} />
      {:else}
        <span class="fb-icon"><Icon name={result.outcome === 'correct' ? 'check' : 'info'} size={26} /></span>
      {/if}
      {#if tier === 1 && result.outcome === 'correct'}<span class="yes"><Burst text="Yes!" size={116} tilt={8} /></span>{/if}
      <div class="fb-text">
        <strong>{feedbackTitle}</strong>
        <p>{result.hint ?? result.explain}</p>
      </div>
      {#if result.hint ?? result.explain}
        <NarrateButton text={result.hint ?? result.explain ?? ''} id="fb-{question.id}" label={false} />
      {/if}
      {#if resolved && onnext}
        <Button onclick={onnext}>{nextLabel} <Icon name="next" /></Button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .qcard {
    display: flex;
    flex-direction: column;
    gap: 18px;
    width: 100%;
  }
  .prompt-row {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .picture {
    font-size: 92px;
    flex: none;
  }
  .prompt {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: var(--fs-h2);
  }
  .tier-2 .prompt {
    font-size: var(--fs-h3);
    line-height: 1.3;
  }
  .instruction {
    margin: -6px 0 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .options {
    display: grid;
    gap: 14px;
  }
  .options.pics {
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  }
  .options.tf {
    grid-template-columns: 1fr 1fr;
  }
  .option {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: var(--target);
    padding: 14px 20px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    text-align: left;
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--fs-body);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast),
      background var(--dur-fast);
  }
  .pics .option,
  .tf .option {
    flex-direction: column;
    justify-content: center;
    text-align: center;
    padding: 22px 16px;
    box-shadow: var(--shadow-sm);
  }
  /* Picture answers are little trading cards: the drawing on a burst of colour, its name below. */
  .pics .option:has(.o-emoji),
  .tf .option {
    justify-content: flex-start;
    gap: 0;
    padding: 0;
    overflow: hidden;
  }
  .option:nth-child(4n + 1) { --c: var(--sun); }
  .option:nth-child(4n + 2) { --c: var(--sky); }
  .option:nth-child(4n + 3) { --c: var(--rose); }
  .option:nth-child(4n + 4) { --c: var(--mint); }
  .option:hover:not(:disabled) {
    transform: translate(-2px, -4px);
  }
  .option:disabled {
    cursor: default;
  }
  .option.sel {
    outline: 4px solid var(--primary);
    outline-offset: 1px;
    background: var(--primary-soft);
  }
  .option.right {
    outline: 4px solid var(--mint);
    outline-offset: 1px;
    background: var(--mint-soft);
  }
  .option.wrong {
    outline: 4px solid var(--rose);
    outline-offset: 1px;
    background: var(--rose-soft);
    opacity: 0.75;
    animation: wiggle 0.45s ease;
  }
  .o-emoji {
    display: grid;
    place-items: center;
    align-self: stretch;
    height: 128px;
    background: repeating-conic-gradient(
      from 5deg at 50% 60%,
      color-mix(in srgb, var(--c) 52%, var(--surface)) 0 10deg,
      color-mix(in srgb, var(--c) 30%, var(--surface)) 10deg 20deg
    );
    font-size: 84px;
  }
  .o-emoji + .o-text {
    display: grid;
    flex: 1;
    place-items: center;
    padding: 13px 14px 15px;
    line-height: 1.25;
  }
  .tier-2 .option {
    box-shadow: none;
    font-family: var(--font-body);
    font-weight: 400;
    padding: 12px 16px;
  }
  .letter {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background: var(--surface-2);
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
    flex: none;
  }
  .sel .letter {
    background: var(--primary);
    color: var(--primary-ink);
  }
  .mark {
    position: absolute;
    top: 10px;
    right: 10px;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: var(--w-thin) solid #1b1838;
    background: var(--mint);
    color: var(--mint-ink);
  }
  .box {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 8px;
    border: var(--w-line) solid var(--edge);
    flex: none;
  }
  .sel .box {
    background: var(--primary);
    color: var(--primary-ink);
  }
  .slots {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 10px;
  }
  .slot {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 58px;
    padding: 6px 10px;
    border-radius: var(--radius);
    border: 2px dashed var(--ink-faint);
  }
  .slot.filled {
    border-style: solid;
    background: var(--surface);
  }
  .slot.right {
    border-color: var(--mint);
  }
  .n {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--surface-2);
    font-family: var(--font-heading);
    font-weight: 600;
    flex: none;
  }
  .pool {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    min-height: 10px;
  }
  .chip-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 8px 16px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius-sm);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    cursor: pointer;
    transition: transform var(--dur-fast) var(--ease-spring), border-color var(--dur-fast);
  }
  .chip-btn.big {
    min-height: 58px;
    font-size: var(--fs-body);
    box-shadow: var(--shadow-sm);
  }
  .chip-btn.small {
    min-height: 40px;
    padding: 4px 12px;
  }
  .chip-btn:hover:not(:disabled) {
    transform: translateY(-2px);
  }
  .chip-btn.sel {
    outline: 4px solid var(--primary);
    outline-offset: 1px;
    background: var(--primary-soft);
    transform: translateY(-4px) scale(1.03);
  }
  .chip-btn.right {
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .bins {
    display: grid;
    grid-template-columns: repeat(var(--n), 1fr);
    gap: 14px;
  }
  .bin {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px;
    min-height: 150px;
    border-radius: var(--radius);
    background: var(--surface-2);
    border: 3px dashed var(--ink-faint);
    transition: border-color var(--dur-fast);
  }
  .bin.armed {
    border-color: color-mix(in srgb, var(--primary) 55%, var(--line));
  }
  .bin-target {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 56px;
    border: none;
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
    cursor: pointer;
  }
  .bin-emoji {
    font-size: 30px;
  }
  .bin-items {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .check-row {
    display: flex;
    justify-content: center;
    margin-top: 4px;
  }
  .feedback {
    position: relative;
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 16px 22px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    box-shadow: var(--shadow-sm);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .feedback.correct {
    background: var(--mint-soft);
  }
  .feedback.tryAgain,
  .feedback.revealed {
    background: var(--amber-soft);
  }
  .yes {
    position: absolute;
    right: -26px;
    top: -46px;
  }
  .fb-text {
    flex: 1;
  }
  .fb-text strong {
    font-family: var(--font-display);
    font-weight: var(--display-weight);
    font-size: calc(var(--fs-body) * 1.1);
  }
  .fb-text p {
    margin: 2px 0 0;
  }
  .fb-icon {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--surface);
    flex: none;
  }
  .correct .fb-icon {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .tryAgain .fb-icon,
  .revealed .fb-icon {
    color: var(--amber-ink);
  }

  /* Phones: the explanation gets the width, and the button a row of its own. */
  @media (max-width: 640px) {
    .prompt-row {
      flex-wrap: wrap;
      gap: 10px 12px;
    }
    .prompt {
      flex-basis: 0;
      overflow-wrap: break-word;
    }
    /* The question's picture goes above its words, not beside them. */
    .picture {
      flex: 1 0 100%;
      font-size: 72px;
      text-align: center;
    }
    .options.pics {
      grid-template-columns: minmax(0, 1fr);
    }
    .options.tf {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .chip-btn {
      min-width: 0;
      padding: 8px 12px;
      text-align: left;
    }
    .bins {
      grid-template-columns: repeat(auto-fit, minmax(max(33%, 128px), 1fr));
      gap: 10px;
    }
    .bin {
      min-width: 0;
      min-height: 110px;
      padding: 8px;
    }
    .bin-target {
      gap: 6px;
      padding: 4px 6px;
      line-height: 1.15;
    }
    .feedback {
      flex-wrap: wrap;
      gap: 12px;
      padding: 14px;
    }
    .feedback > :global(.bit) {
      width: 56px;
      height: auto;
    }
    .fb-text {
      flex: 1 1 0;
      min-width: 0;
    }
    .feedback > :global(.btn) {
      flex: 1 0 100%;
    }
    .yes {
      right: -22px;
      top: -40px;
      scale: 0.62;
    }
  }
</style>
