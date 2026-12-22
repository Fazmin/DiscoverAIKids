<!--
  Attention Highlighter (Lab 8). A few sentences with hand-written attention weights,
  clearly labelled as an illustration (no model runs). For each sentence the child
  first picks the word that a highlighted word (such as "it") refers to; then the
  attention from that word is revealed as arcs and shading, with the weights as
  percentages. Afterwards, any word marked with a dot can be clicked to see where it
  "looks". Weights not written for a word are spread evenly, so each row adds up to 100%.

  props: { sentences: [{ text: string,                 // the sentence, words split by spaces
                         ask: string,                  // the word whose attention is the puzzle (e.g. "it")
                         answer: string,               // the word it should attend to most
                         question?: string,            // optional wording for the puzzle
                         rows: { [word]: { [word]: number } } }] }   // hand-written weights (0–1) per word
  Words are matched without punctuation, lower-case; a repeated word means its first use.
  metrics: { sentences, firstTry, explored }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { attentionRow, bare, wordsOf } from '$lib/sims/textmodel';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Sentence = { text: string; ask: string; answer: string; question?: string; rows: Record<string, Record<string, number>> };
  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const sentences: Sentence[] = (Array.isArray(props.sentences) ? props.sentences : []).filter((s: Sentence) => s && typeof s.text === 'string');

  let index = $state(0);
  let phase = $state<'guess' | 'reveal'>('guess');
  let focus = $state(-1);
  let wrongPick = $state(-1);
  let tries = 0;
  let firstTry = 0;
  let explored = $state(new Set<string>());
  let done = false;
  let rowEl = $state<HTMLDivElement | null>(null);
  let xs = $state<{ x: number; w: number }[]>([]);

  const s = $derived(sentences[index]);
  const words = $derived(s ? wordsOf(s.text) : []);
  /** A word as quoted in messages: without the punctuation stuck to it. */
  const q = (i: number) => words[i]?.replace(/^[“"']+|[.,!?;:”"']+$/g, '') ?? '';
  const keys = $derived(words.map(bare));
  const askIndex = $derived(s ? keys.indexOf(bare(s.ask)) : -1);
  const answerIndex = $derived(s ? keys.indexOf(bare(s.answer)) : -1);
  /** Hand-written rows, turned into word index → weight. */
  const rows = $derived.by(() => {
    const out = new Map<number, number[]>();
    if (!s) return out;
    for (const [w, targets] of Object.entries(s.rows ?? {})) {
      const i = keys.indexOf(bare(w));
      if (i < 0) continue;
      const authored: Record<number, number> = {};
      for (const [t, v] of Object.entries(targets)) {
        const j = keys.indexOf(bare(t));
        if (j >= 0) authored[j] = Number(v);
      }
      out.set(i, attentionRow(words.length, authored));
    }
    return out;
  });
  const weights = $derived(phase === 'reveal' && focus >= 0 ? (rows.get(focus) ?? null) : null);
  const ranked = $derived(
    weights
      ? weights
          .map((w, i) => ({ w, i }))
          .filter((e) => e.i !== focus || e.w > 0.1)
          .sort((a, b) => b.w - a.w)
          .slice(0, 3)
      : [],
  );

  const askText = (x: Sentence | undefined) => ({
    mood: 'think',
    text: x ? (x.question ?? `When the model reads “${x.ask}”, which word should it pay the most attention to? Click the word that “${x.ask}” means.`) : '',
  });
  let message = $state(askText(sentences[0]));

  $effect(() => {
    // Measure each word so the arcs can be drawn between them.
    void words;
    if (!rowEl) return;
    const id = requestAnimationFrame(() => {
      if (!rowEl) return;
      xs = [...rowEl.querySelectorAll<HTMLElement>('.word')].map((el) => ({ x: el.offsetLeft, w: el.offsetWidth }));
    });
    return () => cancelAnimationFrame(id);
  });

  function click(i: number) {
    if (!s) return;
    if (phase === 'guess') {
      if (i === askIndex) return;
      tries += 1;
      if (i !== answerIndex) {
        wrongPick = i;
        sfx.soft();
        message = {
          mood: 'think',
          text: s.question
            ? `Not quite: “${q(i)}” doesn't settle it. Which other word in the sentence gives the clue?`
            : `Not quite: “${q(i)}” doesn't fit. Read the end of the sentence again: which word could “${words.slice(askIndex).join(' ').replace(/[.!?,]$/, '')}” be about?`,
        };
        return;
      }
      if (tries === 1) firstTry += 1;
      wrongPick = -1;
      phase = 'reveal';
      focus = askIndex;
      sfx.chime();
      const w = rows.get(askIndex)?.[answerIndex] ?? 0;
      message = {
        mood: 'cheer',
        text: `Yes! In this illustration, “${s.ask}” puts ${Math.round(w * 100)}% of its attention on “${q(answerIndex)}”. ${index === sentences.length - 1 ? '' : 'Click other dotted words, then go on.'}`,
      };
      if (index === sentences.length - 1 && !done) {
        done = true;
        sfx.fanfare();
        oncomplete({ sentences: sentences.length, firstTry, explored: explored.size });
      }
      return;
    }
    if (!rows.has(i)) return;
    focus = i;
    explored = new Set([...explored, `${index}:${i}`]);
    sfx.pop();
    const top = rows.get(i)!.map((w, j) => ({ w, j })).filter((e) => e.j !== i).sort((a, b) => b.w - a.w)[0];
    message = { mood: 'talk', text: `“${q(i)}” looks most at “${q(top.j)}” (${Math.round(top.w * 100)}%).` };
    if (done) oncomplete({ sentences: sentences.length, firstTry, explored: explored.size });
  }

  function next() {
    index += 1;
    phase = 'guess';
    focus = -1;
    wrongPick = -1;
    tries = 0;
    message = askText(sentences[index]);
    sfx.pop();
  }

  const arc = (a: number, b: number) => {
    const x1 = xs[a] ? xs[a].x + xs[a].w / 2 : 0;
    const x2 = xs[b] ? xs[b].x + xs[b].w / 2 : 0;
    const h = Math.min(78, 18 + Math.abs(x2 - x1) * 0.22);
    return `M${x1} 86 C${x1} ${86 - h}, ${x2} ${86 - h}, ${x2} 86`;
  };
</script>

{#if s}
  <div class="ah tier-{tier}">
    <div class="card stage">
      <div class="top">
        <span class="chip illus">🖐️ An illustration: these weights were written by hand, not learned by a model</span>
        <span class="mono count">Sentence {index + 1} of {sentences.length}</span>
      </div>
      <div class="sentence" bind:this={rowEl}>
        <svg class="arcs" aria-hidden="true">
          {#if weights}
            {#each weights as w, j (j)}
              {#if j !== focus && w >= 0.04}
                <path d={arc(focus, j)} style="stroke-width: {1 + w * 14}; opacity: {0.25 + w * 0.75}" />
              {/if}
            {/each}
          {/if}
        </svg>
        {#each words as w, i (i)}
          <button
            class={[
              'word',
              {
                ask: i === askIndex,
                focus: i === focus,
                answer: phase === 'reveal' && i === answerIndex,
                wrong: i === wrongPick,
                dotted: phase === 'reveal' && rows.has(i),
              },
            ]}
            data-word={keys[i]}
            style={weights && i !== focus ? `--w: ${weights[i]}` : ''}
            aria-pressed={i === focus}
            aria-label="{w}{weights && i !== focus ? `, attention ${Math.round(weights[i] * 100)}%` : ''}"
            onclick={() => click(i)}
          >
            <span class="wt">{w}</span>
            <span class="mono pc">{weights && i !== focus ? `${Math.round(weights[i] * 100)}%` : ''}</span>
          </button>
        {/each}
      </div>
      <div class="legend">
        {#if phase === 'reveal' && weights}
          <p class="eyebrow">Attention from “{q(focus)}”</p>
          <p class="ranked mono">
            {#each ranked as r, k (r.i)}{k ? ' · ' : ''}{bare(words[r.i])} {Math.round(r.w * 100)}%{/each}
          </p>
          <p class="tiny">Thicker arcs and darker words mean more attention. Each word's attention adds up to 100%. Words with a dot have weights to explore.</p>
        {:else}
          <p class="tiny">The highlighted word is “{s.ask}”. A transformer works out, for every word, how much to look at each other word.</p>
        {/if}
      </div>
    </div>

    <div class="foot">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p class="say-text" aria-live="polite">{message.text}</p>
      {#if phase === 'reveal' && index < sentences.length - 1}
        <Button class="next-sentence" onclick={next}>Next sentence ➜</Button>
      {/if}
    </div>
  </div>
{:else}
  <p>No sentences.</p>
{/if}

<style>
  .ah {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .stage {
    padding: 14px 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .illus {
    background: var(--sun-soft);
    color: var(--amber-ink);
    white-space: normal;
  }
  .count {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .sentence {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 90px;
  }
  .arcs {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 92px;
    overflow: visible;
    pointer-events: none;
  }
  .arcs path {
    fill: none;
    stroke: var(--accent);
    stroke-linecap: round;
  }
  .word {
    --w: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-height: 60px;
    min-width: 44px;
    padding: 6px 8px;
    border-radius: var(--radius-sm);
    border: var(--w-line) solid var(--edge);
    background: color-mix(in srgb, var(--accent) calc(var(--w) * 85%), var(--surface));
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-body);
    font-family: var(--font-heading);
    position: relative;
  }
  .word.ask {
    border-color: var(--sun-deep);
    box-shadow: 0 0 0 3px var(--sun-soft);
  }
  .word.focus {
    border-color: var(--primary);
    background: var(--primary);
    color: var(--primary-ink);
  }
  .word.answer:not(.focus) {
    border-color: var(--mint);
  }
  .word.wrong {
    animation: wiggle 0.4s;
    border-color: var(--rose);
  }
  .word.dotted::after {
    content: '';
    position: absolute;
    top: 4px;
    right: 4px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--primary);
  }
  .word.focus.dotted::after {
    background: var(--primary-ink);
  }
  .pc {
    font-size: 12px;
    min-height: 1.2em;
  }
  .legend {
    min-height: 74px;
  }
  .legend .eyebrow {
    margin: 0;
  }
  .ranked {
    margin: 2px 0;
    font-size: var(--fs-small);
  }
  .tiny {
    margin: 0;
    font-size: 13px;
    color: var(--ink-soft);
  }
  .foot {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .say-text {
    margin: 0;
    flex: 1;
    padding: 10px 14px;
    border-radius: var(--radius);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    font-size: var(--fs-small);
    line-height: 1.4;
  }
</style>
