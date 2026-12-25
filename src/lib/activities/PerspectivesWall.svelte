<!--
  The Perspectives Wall (Lab 15). Three fictional, anonymous people (an optimist, a
  cautious voice and a sceptic) answer one big question, each with reasons. The student
  opens all three, then states their own view: where they stand, plus the 2–3 reasons
  they find most convincing, ranked. Posting the view completes the activity. There is
  no right answer, and the student can change their view and post again.

  props: {
    question: string,
    perspectives: [{ stance, who, emoji, view, reasons: [string] }],   // 2–4 of them
    stances?: [string],     // choices for "where do you stand?"
    pick?: number           // most reasons to rank (default 3; at least 2 needed)
  }
  metrics: { read, reasons, perspectives }   // perspectives = how many views the ranked reasons came from
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Perspective = { stance: string; who: string; emoji?: string; view: string; reasons: string[] };
  type Reason = { id: string; text: string; p: number };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const question: string = props.question ?? '';
  // svelte-ignore state_referenced_locally
  const people: Perspective[] = props.perspectives ?? [];
  // svelte-ignore state_referenced_locally
  const stances: string[] = props.stances ?? ['Mostly optimistic', 'Mostly cautious', 'Mostly sceptical', 'A mix of these', 'Not sure yet'];
  // svelte-ignore state_referenced_locally
  const pick: number = Math.max(2, props.pick ?? 3);
  const MIN = 2;
  const reasons: Reason[] = people.flatMap((p, pi) => p.reasons.map((text, ri) => ({ id: `${pi}-${ri}`, text, p: pi })));
  const TONES = ['sun', 'sky', 'rose', 'mint'];

  let stage = $state<'wall' | 'mine' | 'posted'>('wall');
  let opened = $state<boolean[]>(people.map(() => false));
  let stance = $state<number | null>(null);
  let ranked = $state<string[]>([]);
  let message = $state({ mood: 'talk', text: 'Open each card to read that person’s reasons. Which ones are strongest?' });

  const readCount = $derived(opened.filter(Boolean).length);
  const byId = (id: string) => reasons.find((r) => r.id === id)!;
  const sources = $derived(new Set(ranked.map((id) => byId(id).p)).size);

  function open(i: number) {
    if (opened[i]) return;
    opened[i] = true;
    sfx.pop();
    const left = people.length - opened.filter(Boolean).length;
    message =
      left === 0
        ? { mood: 'cheer', text: 'You’ve read all the views. Notice that each one has real evidence behind it. Now, what do you think?' }
        : { mood: 'talk', text: `${left === 1 ? 'One more view' : `${left} more views`} to read.` };
  }

  function toMine() {
    if (readCount < people.length) {
      sfx.soft();
      message = { mood: 'think', text: 'Read every view first: open the cards you haven’t seen yet. Good judges hear all sides.' };
      return;
    }
    stage = 'mine';
    sfx.pop();
    message = { mood: 'talk', text: `Pick where you stand, then choose ${MIN} or ${pick} reasons that convince you most, from any card.` };
  }

  function chooseStance(i: number) {
    stance = i;
    sfx.pop();
  }

  function toggle(id: string) {
    if (ranked.includes(id)) {
      ranked = ranked.filter((x) => x !== id);
      sfx.pop();
      return;
    }
    if (ranked.length >= pick) {
      sfx.soft();
      message = { mood: 'think', text: `You can rank up to ${pick}. Remove one to swap it for this reason.` };
      return;
    }
    ranked = [...ranked, id];
    sfx.pop();
    message = { mood: 'talk', text: ranked.length > 1 ? 'Use the arrows to put the most convincing reason first.' : 'Good. Pick another, or more.' };
  }

  function move(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= ranked.length) return;
    const next = [...ranked];
    [next[i], next[j]] = [next[j], next[i]];
    ranked = next;
    sfx.pop();
  }

  function post() {
    if (stance === null) {
      sfx.soft();
      message = { mood: 'think', text: 'First pick where you stand. “Not sure yet” is a fine answer too.' };
      return;
    }
    if (ranked.length < MIN) {
      sfx.soft();
      message = { mood: 'think', text: `Choose at least ${MIN} reasons, so you can rank them.` };
      return;
    }
    stage = 'posted';
    sfx.fanfare();
    message = {
      mood: 'cheer',
      text:
        sources > 1
          ? 'Posted! Your reasons come from more than one view. Many experts mix views too.'
          : 'Posted! Your reasons all come from one view. Can you think of the best reply from the other side?',
    };
    oncomplete({ read: readCount, reasons: ranked.length, perspectives: sources });
  }

  function edit() {
    stage = 'mine';
    sfx.pop();
    message = { mood: 'talk', text: 'Changing your mind when you meet a good reason is a strength, not a weakness.' };
  }
</script>

<div class="pw tier-{tier}">
  <p class="question"><span class="eyebrow">The question</span> {question}</p>

  {#if stage === 'wall'}
    <div class="wall" style="--n: {people.length}">
      {#each people as p, i}
        <article class={['view card', `tone-${TONES[i % TONES.length]}`, { open: opened[i] }]}>
          <header>
            <span class="avatar emoji" aria-hidden="true">{p.emoji ?? '🧑'}</span>
            <div>
              <h3>{p.who}</h3>
              <span class="stance chip">{p.stance}</span>
            </div>
          </header>
          <p class="quote">“{p.view}”</p>
          {#if opened[i]}
            <ul class="reasons">
              {#each p.reasons as r}<li>{r}</li>{/each}
            </ul>
          {:else}
            <button class="reveal" type="button" onclick={() => open(i)}>Read their reasons ({p.reasons.length})</button>
          {/if}
        </article>
      {/each}
    </div>
  {:else if stage === 'mine'}
    <div class="stances" role="radiogroup" aria-label="Where do you stand?">
      <span class="label">Where do you stand?</span>
      {#each stances as s, i}
        <button class={['stance-btn', { on: stance === i }]} role="radio" aria-checked={stance === i} type="button" onclick={() => chooseStance(i)}>{s}</button>
      {/each}
    </div>
    <div class="mine">
      <div class="pool" style="--n: {people.length}">
        {#each people as p, pi}
          <div class={['col', `tone-${TONES[pi % TONES.length]}`]}>
            <span class="col-head"><span class="emoji" aria-hidden="true">{p.emoji}</span> {p.stance}</span>
            {#each reasons.filter((r) => r.p === pi) as r (r.id)}
              {const rank = $derived(ranked.indexOf(r.id))}
              <button class={['reason', { on: rank >= 0 }]} type="button" aria-pressed={rank >= 0} onclick={() => toggle(r.id)}>
                {#if rank >= 0}<span class="rank mono" aria-hidden="true">{rank + 1}</span>{/if}
                <span>{r.text}</span>
              </button>
            {/each}
          </div>
        {/each}
      </div>
      <div class="ranking card">
        <span class="eyebrow">Your reasons, most convincing first</span>
        {#if ranked.length === 0}
          <p class="empty">Choose {MIN}–{pick} reasons from the cards.</p>
        {:else}
          <ol>
            {#each ranked as id, i (id)}
              {const r = $derived(byId(id))}
              <li class={['ranked', `tone-${TONES[r.p % TONES.length]}`]}>
                <span class="num mono">{i + 1}</span>
                <span class="r-text">{r.text}</span>
                <span class="tools">
                  <button class="tool up" type="button" aria-label="Move up: {r.text}" disabled={i === 0} onclick={() => move(i, -1)}>↑</button>
                  <button class="tool down" type="button" aria-label="Move down: {r.text}" disabled={i === ranked.length - 1} onclick={() => move(i, 1)}>↓</button>
                  <button class="tool remove" type="button" aria-label="Remove: {r.text}" onclick={() => toggle(id)}>✕</button>
                </span>
              </li>
            {/each}
          </ol>
        {/if}
        <Button class="post" onclick={post}>Post my view</Button>
      </div>
    </div>
  {:else}
    <div class="posted">
      <article class="my-view card">
        <span class="eyebrow">My view</span>
        <h3>{stance !== null ? stances[stance] : ''}</h3>
        <p class="because">Because, most convincing first:</p>
        <ol>
          {#each ranked as id (id)}
            {const r = $derived(byId(id))}
            <li>
              <span>{r.text}</span>
              <span class={['from chip', `tone-${TONES[r.p % TONES.length]}`]}>{people[r.p].stance}</span>
            </li>
          {/each}
        </ol>
        <p class="sources mono">Reasons drawn from {sources} of {people.length} views</p>
      </article>
      <div class="after">
        <p>There’s no right answer here: experts disagree too. Good thinkers say what evidence would change their mind.</p>
        <Button variant="secondary" class="edit" onclick={edit}>Change my view</Button>
      </div>
    </div>
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p>{message.text}</p>
    {#if stage === 'wall'}
      <span class="count mono">{readCount} of {people.length} read</span>
      <Button class="to-mine" onclick={toMine}>Share your view →</Button>
    {/if}
  </div>
</div>

<style>
  .pw {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
  }
  .question {
    margin: 0;
    padding: 10px 16px;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--accent) 10%, var(--surface));
    border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line));
    font-family: var(--font-heading);
    font-size: var(--fs-body);
  }
  .question .eyebrow {
    margin-right: 8px;
  }
  .tone-sun {
    --tone: var(--sun);
    --tone-soft: var(--sun-soft);
  }
  .tone-sky {
    --tone: var(--sky);
    --tone-soft: color-mix(in srgb, var(--sky) 16%, var(--surface));
  }
  .tone-rose {
    --tone: var(--rose);
    --tone-soft: var(--rose-soft);
  }
  .tone-mint {
    --tone: var(--mint);
    --tone-soft: var(--mint-soft);
  }
  .wall {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 14px;
  }
  .view {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 16px;
    border-top: 5px solid var(--tone);
  }
  .view header {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: var(--tone-soft);
    font-size: 26px;
    flex: none;
  }
  .view h3 {
    margin: 0 0 2px;
    font-size: var(--fs-body);
  }
  .stance {
    padding: 1px 10px;
    font-size: var(--fs-tiny);
    background: var(--tone-soft);
    color: var(--ink);
  }
  .quote {
    margin: 0;
    font-style: italic;
    line-height: 1.35;
  }
  .reasons {
    margin: 0;
    padding-left: 20px;
    display: grid;
    gap: 6px;
    font-size: var(--fs-small);
    line-height: 1.35;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .reveal {
    margin-top: auto;
    min-height: 44px;
    border: 1px dashed color-mix(in srgb, var(--tone) 70%, var(--line));
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-weight: 600;
    cursor: pointer;
  }
  .reveal:hover {
    background: var(--tone-soft);
  }
  .count {
    flex: none;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .stances {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
  .label {
    font-weight: 700;
    margin-right: 4px;
  }
  .stance-btn {
    min-height: 44px;
    padding: 0 16px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: var(--fs-small);
    font-weight: 600;
    cursor: pointer;
  }
  .stance-btn.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .mine {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .pool {
    display: grid;
    grid-template-columns: repeat(var(--n), minmax(0, 1fr));
    gap: 10px;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .col-head {
    font-size: var(--fs-tiny);
    font-weight: 700;
    color: var(--ink-soft);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    border-bottom: 3px solid var(--tone);
    padding-bottom: 2px;
  }
  .reason {
    position: relative;
    min-height: 44px;
    padding: 8px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface);
    text-align: left;
    font-size: var(--fs-tiny);
    line-height: 1.35;
    cursor: pointer;
  }
  .reason:hover {
    border-color: var(--tone);
  }
  .reason.on {
    background: var(--tone-soft);
    border: 2px solid var(--tone);
    padding: 7px 9px 7px 30px;
  }
  .rank {
    position: absolute;
    left: 6px;
    top: 7px;
    display: grid;
    place-items: center;
    width: 19px;
    height: 19px;
    border-radius: 50%;
    background: var(--ink);
    color: var(--surface);
    font-size: 12px;
    font-weight: 700;
  }
  .ranking {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .ranking .eyebrow {
    margin: 0;
  }
  .empty {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .ranking ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  .ranked {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 4px 4px 8px;
    border-left: 4px solid var(--tone);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font-size: var(--fs-tiny);
    line-height: 1.3;
  }
  .num {
    font-weight: 700;
    font-size: var(--fs-small);
  }
  .r-text {
    flex: 1;
  }
  .tools {
    display: flex;
    gap: 2px;
    flex: none;
  }
  .tool {
    width: 44px;
    height: 44px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-size: 17px;
    font-weight: 700;
    cursor: pointer;
  }
  .tool:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .ranking :global(.post) {
    align-self: flex-end;
  }
  .posted {
    display: grid;
    grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
    gap: 16px;
    align-items: center;
  }
  .my-view {
    padding: 16px 20px;
    border-top: 5px solid var(--accent);
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .my-view .eyebrow {
    margin: 0;
  }
  .my-view h3 {
    margin: 4px 0 6px;
  }
  .because {
    margin: 0 0 6px;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .my-view ol {
    margin: 0;
    padding-left: 22px;
    display: grid;
    gap: 8px;
  }
  .my-view li {
    line-height: 1.35;
  }
  .from {
    margin-left: 8px;
    padding: 0 8px;
    font-size: var(--fs-tiny);
    background: var(--tone-soft);
    color: var(--ink);
  }
  .sources {
    margin: 10px 0 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .after p {
    margin: 0 0 12px;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 16px 6px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
  }
  .say p {
    flex: 1;
    margin: 0;
    font-size: var(--fs-small);
  }

  /* Phones. */
  @media (max-width: 640px) {
    .wall,
    .mine,
    .pool,
    .posted {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
