<!--
  Build a decision tree by hand. Select a node, then choose a yes/no question to split
  the animal cards that reach it; every leaf predicts the most common class of its
  training cards. Then test the tree on tricky animals (penguin, bat, whale, platypus,
  crocodile) and watch hand-written rules break.

  props: {
    mode: 'build' | 'fix',   // build: start empty with surface questions; the goal is 12/12
                             //   on the training cards, then testing on the tricky animals.
                             // fix: start from `start`, tricky animals shown, expert questions
                             //   unlocked; the goal is every training card and tricky animal right.
    start?: { [path]: questionId }   // fix mode's starting tree ("" root, then y/n per answer)
  }
  metrics: { questions, trainRight, trickyRight, expertUsed }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import {
    CLASSES,
    MAX_QUESTION_DEPTH,
    QUESTIONS,
    TRAINING,
    TRICKY,
    ask,
    leafLabel,
    nodes,
    pathQuestions,
    predict,
    prune,
    questionCount,
    route,
    score,
    type Animal,
    type ClassId,
    type QuestionId,
    type Tree,
  } from '$lib/sims/tree';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const fix = props.mode === 'fix';
  // svelte-ignore state_referenced_locally
  const startTree: Tree = fix ? { ...(props.start ?? { '': 'fly', n: 'water', nn: 'fur' }) } : {};

  let tree = $state<Tree>(startTree);
  let selected = $state('');
  let tested = $state(fix);
  let hints = $state(0);
  let message = $state({
    mood: 'talk',
    text: fix
      ? 'This tree sorts all 12 training cards, but look at the tricky animals at the bottom. Can you fix it?'
      : 'Select a node, then choose a yes/no question. Each question splits the cards that reach it.',
  });

  const questions = QUESTIONS.filter((q) => fix || !q.expert);
  const qText = (id: QuestionId) => QUESTIONS.find((q) => q.id === id)!.text;
  const cls = (id: ClassId | null) => CLASSES.find((c) => c.id === id);

  const LEVEL = 80;
  const all = $derived(nodes(tree));
  const train = $derived(score(tree, TRAINING));
  const tricky = $derived(score(tree, TRICKY));
  const leafOf = (path: string) => leafLabel(tree, path);
  const here = (path: string, pool: Animal[]) => pool.filter((a) => route(tree, a).startsWith(path));
  const sel = $derived({
    path: selected,
    q: tree[selected] as QuestionId | undefined,
    steps: pathQuestions(tree, selected),
    cards: here(selected, TRAINING),
    odd: tested ? here(selected, TRICKY) : [],
    leaf: tree[selected] ? null : leafOf(selected),
  });

  /** Left-to-right position of a node, as a fraction of the diagram width. */
  function xOf(path: string) {
    let i = 0;
    for (const ch of path) i = i * 2 + (ch === 'n' ? 1 : 0);
    return (i + 0.5) / 2 ** path.length;
  }
  const yOf = (path: string) => 10 + path.length * LEVEL;

  function describe(path: string) {
    const q = tree[path];
    const n = here(path, TRAINING).length;
    if (q) return `Question: ${qText(q)} ${n} training cards reach here.`;
    const l = leafOf(path);
    return l.cls ? `Leaf: predicts ${cls(l.cls)!.name}. ${n} training cards${l.pure ? ', all the same class' : ', mixed classes'}.` : 'Leaf: no training cards reach here.';
  }

  /** Reports once the goal is reached, then again only if a number gets better. */
  let best: Record<string, number> | null = null;
  function report() {
    const t = score(tree, TRAINING);
    const k = score(tree, TRICKY);
    const goal = fix ? t.right === t.total && k.right === k.total : t.right === t.total && tested;
    if (!goal && !best) return;
    const expertUsed = Object.values(tree).filter((q) => QUESTIONS.find((x) => x.id === q)?.expert).length;
    const m: Record<string, number> = { questions: questionCount(tree), trainRight: t.right, trickyRight: k.right, expertUsed };
    if (!best) {
      best = m;
      sfx.fanfare();
      oncomplete(m);
      return;
    }
    const merged = Object.fromEntries(Object.keys(m).map((key) => [key, Math.max(best![key], m[key])]));
    if (Object.keys(m).some((key) => merged[key] > best![key])) {
      best = merged;
      oncomplete(merged);
    }
  }

  function choose(q: QuestionId) {
    if (selected.length > MAX_QUESTION_DEPTH) return;
    const before = score(tree, TRAINING).right;
    const beforeTricky = score(tree, TRICKY).right;
    tree = ask(tree, selected, q);
    sfx.pop();
    const t = score(tree, TRAINING);
    const k = score(tree, TRICKY);
    if (fix && k.right === k.total && t.right === t.total) {
      message = { mood: 'cheer', text: 'Every animal sorted, tricky ones too. The expert questions get at what really makes a mammal, a bird or a fish.' };
    } else if (t.right === t.total && !tested) {
      message = { mood: 'cheer', text: 'All 12 training cards sorted! Now test your tree on animals it has never seen.' };
    } else if (tested && k.right > beforeTricky) {
      message = { mood: 'cheer', text: `Better: ${k.right} of ${k.total} tricky animals right now.` };
    } else if (t.right > before) {
      message = { mood: 'talk', text: `${t.right} of 12 training cards right. Select a mixed leaf (⚠) and split it again.` };
    } else {
      message = { mood: 'think', text: 'That question didn’t separate these cards. Try a different one, or split another node.' };
    }
    // Move on to the next leaf that still mixes classes, if there is one.
    selected = firstMixedLeaf() ?? selected;
    report();
  }

  function firstMixedLeaf() {
    return nodes(tree).find((p) => !tree[p] && !leafOf(p).pure && p.length <= MAX_QUESTION_DEPTH);
  }

  function removeQuestion() {
    tree = prune(tree, selected);
    sfx.soft();
    message = { mood: 'talk', text: 'Question removed: that node is a leaf again.' };
  }

  function test() {
    tested = true;
    sfx.chime();
    const k = score(tree, TRICKY);
    const wrong = TRICKY.filter((a) => predict(tree, a) !== a.cls).map((a) => a.name.toLowerCase());
    message =
      k.right === k.total
        ? { mood: 'cheer', text: 'Your tree handles every tricky animal. Impressive rules!' }
        : { mood: 'oops', text: `Your rules broke on the ${wrong.join(', ')}: ${k.right} of ${k.total} right. Real animals don't always follow simple rules.` };
    report();
  }

  function hint() {
    hints += 1;
    const lines = [
      'Biologists don’t sort mammals by fur or by where they live. What do all mammal mothers do?',
      'Try asking “Feeds its babies milk?” at the top of the tree.',
      'Then separate birds with feathers, and fish from reptiles with gills: crocodiles breathe air.',
    ];
    message = { mood: 'think', text: lines[Math.min(hints, lines.length) - 1] };
  }

  function reset() {
    tree = { ...startTree };
    selected = '';
    sfx.soft();
    message = { mood: 'talk', text: 'Back to the start.' };
  }

  const pct = (r: { right: number; total: number }) => Math.round((100 * r.right) / r.total);
</script>

<div class="tb" data-mode={fix ? 'fix' : 'build'}>
  <div class="tree card">
    <div class="scores">
      <span class="score"><span class="eyebrow">Training cards</span> <b class="num mono" data-testid="train-score">{train.right}/{train.total}</b> <small class="mono">({pct(train)}%)</small></span>
      <span class="score">
        <span class="eyebrow">Tricky animals</span>
        {#if tested}
          <b class={['num', 'mono', { low: tricky.right < tricky.total }]} data-testid="tricky-score">{tricky.right}/{tricky.total}</b> <small class="mono">({pct(tricky)}%)</small>
        {:else}
          <span class="muted mono">not tested yet</span>
        {/if}
      </span>
    </div>
    <div class="diagram" style="height: {3 * LEVEL + 66}px">
      <svg class="edges" aria-hidden="true">
        {#each all.filter((p) => p.length > 0) as p (p)}
          <line x1="{xOf(p.slice(0, -1)) * 100}%" y1={yOf(p.slice(0, -1)) + 42} x2="{xOf(p) * 100}%" y2={yOf(p)} class={['edge', p.at(-1) === 'y' ? 'yes' : 'no']} />
          <text x="{((xOf(p.slice(0, -1)) + xOf(p)) / 2) * 100}%" y={(yOf(p.slice(0, -1)) + 42 + yOf(p)) / 2 + 4} class="edge-label" text-anchor="middle">{p.at(-1) === 'y' ? 'yes' : 'no'}</text>
        {/each}
      </svg>
      {#each all as p (p)}
        {const leaf = $derived(tree[p] ? null : leafOf(p))}
        {const oddHere = $derived(tested && leaf ? TRICKY.filter((a) => route(tree, a) === p) : [])}
        <button
          class={['node', `d${p.length}`, tree[p] ? 'question' : 'leaf', { on: selected === p, mixed: leaf && !leaf.pure, empty: leaf && !leaf.cls }]}
          data-path={p}
          style="left: {xOf(p) * 100}%; top: {yOf(p)}px"
          aria-pressed={selected === p}
          aria-label={describe(p)}
          onclick={() => {
            selected = p;
            sfx.pop();
          }}
        >
          {#if tree[p]}
            <span class="qtext">{qText(tree[p])}</span>
          {:else if leaf}
            <span class="label">
              {#if leaf.cls}<span class="emoji">{cls(leaf.cls)!.emoji}</span> {cls(leaf.cls)!.name}{:else}No cards{/if}
              <span class="purity" aria-hidden="true">{leaf.cls ? (leaf.pure ? '✓' : '⚠') : ''}</span>
            </span>
            <span class="cards">
              {#each TRAINING.filter((a) => route(tree, a) === p) as a (a.id)}<span class={['mini', 'emoji', { wrong: a.cls !== leaf.cls }]} title={a.name}>{a.emoji}</span>{/each}
              {#each oddHere as a (a.id)}<span class={['mini', 'emoji', 'odd', { wrong: a.cls !== leaf.cls }]} title={a.name}>{a.emoji}</span>{/each}
            </span>
          {/if}
        </button>
      {/each}
    </div>

    {#if tested}
      <ul class="tricky" aria-label="Tricky animals">
        {#each TRICKY as a (a.id)}
          {const p = $derived(predict(tree, a))}
          <li class={['tcard', p === a.cls ? 'right' : 'wrong']} title={a.note}>
            <span class="tname"><span class="emoji">{a.emoji}</span> {a.name}</span>
            <span class="tpred">→ {cls(p)?.name ?? '?'} <b aria-label={p === a.cls ? 'right' : 'wrong'}>{p === a.cls ? '✓' : '✗'}</b></span>
          </li>
        {/each}
      </ul>
    {/if}
  </div>

  <div class="side">
    <div class="card panel">
      <p class="eyebrow">Selected node</p>
      <p class="where">
        {#if sel.steps.length === 0}The top of the tree (every card starts here){:else}{sel.steps.map((s) => `${qText(s.q)} ${s.yes ? 'yes' : 'no'}`).join(' → ')}{/if}
      </p>
      <div class="here" aria-label="Cards that reach this node">
        {#each [...sel.cards, ...sel.odd] as a (a.id)}
          <span class={['chip-sm', { odd: sel.odd.includes(a) }]} title={a.name}><span class="emoji">{a.emoji}</span>{#if sel.cards.length + sel.odd.length <= 8}&nbsp;{a.name}{:else}<span class="visually-hidden">{a.name}</span>{/if}</span>
        {/each}
        {#if sel.cards.length + sel.odd.length === 0}<span class="muted">No cards reach this node.</span>{/if}
      </div>

      {#if selected.length <= MAX_QUESTION_DEPTH}
        <p class="eyebrow">{sel.q ? 'Change the question' : 'Ask a question here'}</p>
        <div class="qs">
          {#each questions as q (q.id)}
            <button class={['q-btn', { on: sel.q === q.id, expert: q.expert }]} data-q={q.id} aria-pressed={sel.q === q.id} onclick={() => choose(q.id)}>
              {q.text}{#if q.expert}<span class="tag">expert</span>{/if}
            </button>
          {/each}
        </div>
      {:else}
        <p class="muted">This leaf is as deep as the tree can go.</p>
      {/if}
    </div>

    <div class="actions">
      {#if !tested}
        <button class="act primary test-btn" onclick={test} disabled={train.right < train.total}>Test on tricky animals</button>
      {:else if fix}
        <button class="act hint-btn" onclick={hint}>Hint</button>
      {/if}
      {#if sel.q}<button class="act remove" onclick={removeQuestion}>Remove question</button>{/if}
      <button class="act ghost" onclick={reset}>Start over</button>
    </div>

    <div class="say" aria-live="polite">
      <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      {#key message.text}<p class="say-text">{message.text}</p>{/key}
    </div>
  </div>
</div>

<style>
  .tb {
    display: grid;
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .tree {
    padding: 12px 10px 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .diagram {
    position: relative;
  }
  .edges {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .edge {
    stroke: var(--line);
    stroke-width: 3;
  }
  .edge.yes {
    stroke: color-mix(in srgb, var(--mint) 60%, var(--line));
  }
  .edge.no {
    stroke: color-mix(in srgb, var(--rose) 50%, var(--line));
  }
  .edge-label {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--ink-soft);
    paint-order: stroke;
    stroke: var(--surface);
    stroke-width: 4px;
  }
  .node {
    position: absolute;
    transform: translateX(-50%);
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-line) solid var(--edge);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-tiny);
    line-height: 1.2;
    padding: 4px 6px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
  }
  .node.d0,
  .node.d1 {
    width: 156px;
  }
  .node.d2 {
    width: 124px;
  }
  .node.d3 {
    width: 70px;
    padding: 3px 2px;
  }
  .node.question {
    background: color-mix(in srgb, var(--accent) 12%, var(--surface));
    border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
    font-weight: 600;
    min-height: 46px;
  }
  .node.leaf {
    border-color: color-mix(in srgb, var(--mint) 55%, var(--line));
  }
  .node.leaf.mixed {
    border-style: dashed;
    border-color: var(--sun-deep);
    background: color-mix(in srgb, var(--sun) 10%, var(--surface));
  }
  .node.leaf.empty {
    border-color: var(--line);
    color: var(--ink-soft);
  }
  .node.on {
    outline: 3px solid var(--primary);
    outline-offset: 2px;
  }
  .node:focus-visible {
    outline: 4px solid color-mix(in srgb, var(--primary) 75%, transparent);
    outline-offset: 4px;
    box-shadow: 0 0 0 9px var(--primary-soft);
  }
  .label {
    font-weight: 700;
    white-space: nowrap;
  }
  .d3 .label .emoji {
    display: none;
  }
  .purity {
    margin-left: 2px;
  }
  .cards {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 1px;
  }
  .mini {
    font-size: 15px;
    padding: 1px;
    border-radius: 6px;
  }
  .mini.wrong {
    background: color-mix(in srgb, var(--rose) 30%, transparent);
  }
  .mini.odd {
    outline: 2px dashed var(--ink-soft);
    outline-offset: -1px;
  }
  .tricky {
    list-style: none;
    margin: 0;
    padding: 8px 0 0;
    border-top: 2px solid var(--edge-soft);
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }
  .tcard {
    display: flex;
    flex-direction: column;
    gap: 1px;
    padding: 4px 8px;
    border-radius: var(--radius-sm);
    border: var(--w-line) solid var(--edge);
    font-size: var(--fs-tiny);
  }
  .tname {
    font-weight: 700;
    white-space: nowrap;
  }
  .tname .emoji {
    font-size: 18px;
  }
  .tpred {
    font-family: var(--font-mono);
    font-size: 11.5px;
  }
  .tcard.right {
    border-color: var(--mint);
    background: var(--mint-soft);
  }
  .tcard.wrong {
    border-color: var(--rose);
    background: var(--rose-soft);
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .panel {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .eyebrow {
    margin: 2px 0 0;
  }
  .where {
    margin: 0;
    font-size: var(--fs-small);
    font-weight: 600;
  }
  .here {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .chip-sm {
    font-size: 13px;
    padding: 2px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .chip-sm.odd {
    border-style: dashed;
    border-color: var(--ink-soft);
  }
  .qs {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 6px;
  }
  .q-btn {
    min-height: 44px;
    padding: 4px 10px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-tiny);
    text-align: left;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
  }
  .q-btn.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .q-btn.expert {
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
    border-width: 2px;
  }
  .q-btn {
    position: relative;
  }
  .tag {
    position: absolute;
    top: -8px;
    right: 6px;
    background: var(--surface);
    border: 1px solid color-mix(in srgb, var(--accent) 60%, var(--line));
    font-family: var(--font-mono);
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 1px 5px;
    border-radius: 6px;
    color: var(--ink);
  }
  .scores {
    display: flex;
    gap: 24px;
    align-items: baseline;
    padding: 0 6px 6px;
    border-bottom: 2px solid var(--edge-soft);
  }
  .score {
    display: inline-flex;
    align-items: baseline;
    gap: 8px;
  }
  .score .eyebrow {
    margin: 0;
  }
  .num {
    font-size: var(--fs-h3);
  }
  .score small {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .num.low {
    color: var(--amber-ink);
  }
  .muted {
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .act {
    min-height: 44px;
    padding: 0 16px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    font-weight: 600;
    cursor: pointer;
  }
  .act.primary {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .act.ghost {
    background: transparent;
    color: var(--ink-soft);
  }
  .act:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 14px 8px 6px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .say-text {
    margin: 0;
    font-family: var(--font-body);
    font-size: var(--fs-small);
    animation: fade-up var(--dur) var(--ease-out) both;
  }

  /* iPad held upright: the tree gets the full width (deep trees need it), the questions go below. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .tb {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .qs {
      grid-template-columns: minmax(0, 1fr);
    }
    .tricky {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .score {
      flex-wrap: wrap;
    }
  }
</style>
