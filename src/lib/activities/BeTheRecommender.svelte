<!--
  Be the recommender. Two modes:
  - recommend (default): three pretend friends each liked a few shows (with simple
    tags such as space or sports). The child taps a friend, then a show on the shelf
    to suggest. Bit says why it is (or isn't) a good guess, from the shared tags.
    Done when every friend has a good suggestion.
  - bubble: the child picks a show, then keeps tapping "More of the same" and watches
    the app's shelf narrow to one kind (a filter bubble). "Try something new" pops it.
    Done after the first pop; more pops are counted.

  props: { mode?: 'recommend' | 'bubble',
           friends?: [{ name, emoji, liked: [{ title, emoji, tags: string[] }] }],   // recommend
           shelf?: [{ title, emoji, tags: string[] }],                              // recommend
           size?: number, seed?: number }                                           // bubble
  metrics: recommend → { matched, firstTry }; bubble → { popped, sameInARow }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import {
    aShowOf,
    bubbleShelf,
    feedback,
    isBubble,
    moreOfTheSame,
    rate,
    somethingNew,
    streak,
    tagEmoji,
    tagWord,
    type Show,
  } from '$lib/sims/recommend';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Friend = { name: string; emoji: string; liked: Show[] };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const mode: 'recommend' | 'bubble' = props.mode === 'bubble' ? 'bubble' : 'recommend';
  // svelte-ignore state_referenced_locally
  const friends: Friend[] = props.friends ?? [];
  // svelte-ignore state_referenced_locally
  const shelf: Show[] = props.shelf ?? [];
  // svelte-ignore state_referenced_locally
  const size: number = props.size ?? 5;
  // svelte-ignore state_referenced_locally
  const seed: number = props.seed ?? 5;

  let message = $state({
    mood: 'talk',
    text: mode === 'bubble' ? 'Pick any show you like. Let’s see what the app shows next!' : `Look at what ${friends[0]?.name ?? 'each friend'} liked. Then pick a show!`,
  });

  // ---------------------------------------------------------------- recommend mode

  let active = $state(0);
  // Raw (not deeply reactive) so the shows stay the same objects and compare with ===.
  let picks = $state.raw<(Show | null)[]>(friends.map(() => null));
  let tries = friends.map(() => 0);
  let shaking = $state<number | null>(null);
  let finished = false;

  function chooseFriend(i: number) {
    active = i;
    sfx.pop();
    message = picks[i]
      ? { mood: 'cheer', text: `${friends[i].name} already has a good show. You can pick another one!` }
      : { mood: 'talk', text: `What did ${friends[i].name} like? Find a show like that!` };
  }

  function suggest(s: Show, si: number) {
    const f = friends[active];
    if (!f) return;
    const r = rate(f.liked, s);
    tries[active] += 1;
    if (r.verdict !== 'great') {
      sfx.soft();
      shaking = si;
      setTimeout(() => (shaking = null), 460);
      message = { mood: 'think', text: feedback(f.name, r, s) };
      return;
    }
    picks = picks.map((p, i) => (i === active ? s : p));
    sfx.chime();
    message = { mood: 'cheer', text: feedback(f.name, r, s) };
    const next = picks.findIndex((p) => !p);
    if (next >= 0) {
      active = next;
      return;
    }
    if (!finished) {
      finished = true;
      sfx.fanfare();
      message = { mood: 'cheer', text: 'Everyone got a good guess! Apps do this too: they look at what you liked before.' };
      oncomplete({ matched: picks.length, firstTry: tries.filter((t) => t === 1).length });
    }
  }

  // ---------------------------------------------------------------- bubble mode

  let watched = $state.raw<Show[]>([]);
  let popped = $state(0);
  let popping = $state(false);
  let longest = 0;

  const appShelf = $derived(bubbleShelf(watched, size, seed));
  const inBubble = $derived(watched.length > 0 && isBubble(appShelf));
  const run = $derived(streak(watched));

  function watch(s: Show, how: 'pick' | 'same' | 'new') {
    const wasBubble = inBubble;
    const before = run.kind;
    watched = [...watched, s];
    longest = Math.max(longest, streak(watched).n);
    const kind = streak(watched).kind!;
    const word = tagWord(kind);
    const nowBubble = isBubble(bubbleShelf(watched, size, seed));

    if (wasBubble && kind !== before) {
      popped += 1;
      popping = true;
      setTimeout(() => (popping = false), 700);
      sfx.fanfare();
      message = {
        mood: 'cheer',
        text:
          popped === 1
            ? `Pop! You tried ${aShowOf(kind)}. Now the shelf has lots of kinds again!`
            : `Pop! You tried ${aShowOf(kind)}. You popped the bubble again!`,
      };
      oncomplete({ popped, sameInARow: longest });
      return;
    }
    sfx.pop();
    if (nowBubble) {
      message = { mood: 'oops', text: `Every show is ${aShowOf(kind)} now! This is a filter bubble. Try something new!` };
    } else if (how === 'pick' && watched.length === 1) {
      message = { mood: 'talk', text: `The app saw you watch ${aShowOf(kind)}. Now tap “More of the same”!` };
    } else if (how === 'new' || kind !== before) {
      message = { mood: 'talk', text: `You picked ${aShowOf(kind)}! The shelf changes with what you watch.` };
    } else {
      const n = bubbleShelf(watched, size, seed).filter((x) => x.tags[0] === kind).length;
      message = { mood: 'think', text: `Look! Now ${n} of ${size} shows are ${word} shows.` };
    }
  }

  function same() {
    if (inBubble) {
      sfx.soft();
      message = { mood: 'think', text: `It's all ${tagWord(run.kind ?? '')} shows now. Try something new to pop the bubble!` };
      return;
    }
    const s = moreOfTheSame(watched);
    if (s) watch(s, 'same');
  }

  function fresh() {
    watch(somethingNew(watched, seed), 'new');
  }
</script>

{#snippet card(s: Show)}
  <span class="emoji s-emoji">{s.emoji}</span>
  <span class="s-title">{s.title}</span>
  <span class="tags">
    {#each s.tags as t}<span class="tag"><span class="emoji">{tagEmoji(t)}</span> {tagWord(t)}</span>{/each}
  </span>
{/snippet}

<div class="rec tier-{tier}">
  {#if mode === 'recommend'}
    <div class="friends" style="--n: {friends.length}">
      {#each friends as f, i}
        <button class={['friend', { now: i === active, done: !!picks[i] }]} aria-pressed={i === active} onclick={() => chooseFriend(i)}>
          <span class="f-head">
            <span class="emoji f-face">{f.emoji}</span>
            <span class="f-name">{f.name}</span>
            {#if picks[i]}<span class="f-check">✓<span class="visually-hidden"> has a good show</span></span>{/if}
          </span>
          <span class="visually-hidden">liked:</span>
          <span class="f-liked">
            {#each f.liked as s}
              <span class="mini">
                <span class="emoji m-emoji">{s.emoji}</span>
                <span class="m-title">{s.title}</span>
                <span class="m-tags"><span class="emoji" aria-hidden="true">{s.tags.map(tagEmoji).join(' ')}</span> {s.tags.map(tagWord).join(', ')}</span>
              </span>
            {/each}
          </span>
          {#if picks[i]}
            <span class="picked">You picked <span class="emoji">{picks[i]?.emoji}</span> {picks[i]?.title}</span>
          {/if}
        </button>
      {/each}
    </div>

    <p class="shelf-label">Pick a show for <b>{friends[active]?.name}</b>:</p>
    <div class="shelf" aria-label="Shows to suggest">
      {#each shelf as s, si}
        <button class={['show', { shake: shaking === si, chosen: picks[active] === s }]} onclick={() => suggest(s, si)}>
          {@render card(s)}
        </button>
      {/each}
    </div>
  {:else}
    <div class="watched" aria-label="Shows you watched">
      <span class="w-label">You watched:</span>
      {#each watched.slice(-9) as s, i (watched.length - Math.min(9, watched.length) + i)}
        <span class="w-tile emoji" title={s.title}>{s.emoji}</span>
      {/each}
      {#if watched.length === 0}<span class="w-none">nothing yet</span>{/if}
    </div>

    <div class={['shelf-wrap', { bubble: inBubble, popping }]}>
      <span class="shelf-title"><span class="emoji">📱</span> The app shows you:</span>
      {#if inBubble}<span class="bubble-tag"><span class="emoji">🫧</span> Filter bubble!</span>{/if}
      {#if popping}<span class="pop-word" aria-hidden="true">POP!</span>{/if}
      <div class="shelf">
        {#each appShelf as s, si (s.title + si)}
          <button class={['show', { same: run.kind !== null && s.tags[0] === run.kind }]} onclick={() => watch(s, watched.length ? (s.tags[0] === run.kind ? 'same' : 'new') : 'pick')}>
            {@render card(s)}
          </button>
        {/each}
      </div>
    </div>

    <div class="controls">
      <Button variant="secondary" size="lg" class="more-same" disabled={watched.length === 0} onclick={same}>
        <span class="emoji">🔁</span> More of the same
      </Button>
      <Button variant={inBubble ? 'sun' : 'secondary'} size="lg" class={inBubble ? 'try-new glow' : 'try-new'} disabled={watched.length === 0} onclick={fresh}>
        <span class="emoji">🌈</span> Try something new
      </Button>
      {#if popped > 0}<span class="pops chip"><span class="emoji">🫧</span> Popped: {popped}</span>{/if}
    </div>
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    {#key message.text}<p class="say-text">{message.text}</p>{/key}
  </div>
</div>

<style>
  .rec {
    display: flex;
    flex-direction: column;
    gap: 14px;
    width: 100%;
  }

  /* ---------- friends ---------- */
  .friends {
    display: grid;
    grid-template-columns: repeat(var(--n), 1fr);
    gap: 14px;
  }
  .friend {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 14px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--dur-fast),
      box-shadow var(--dur-fast),
      transform var(--dur-fast) var(--ease-spring);
  }
  .friend.now {
    border-color: var(--accent);
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent) 22%, transparent), var(--shadow);
    transform: translateY(-2px);
  }
  .friend.done {
    background: color-mix(in srgb, var(--mint) 10%, var(--surface));
  }
  .f-head {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .f-face {
    font-size: 38px;
  }
  .f-name {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
  }
  .f-check {
    margin-left: auto;
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: var(--mint);
    color: var(--mint-ink);
    font-weight: 800;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .f-liked {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .mini {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 6px 4px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .m-emoji {
    font-size: 28px;
  }
  .m-title {
    font-size: var(--fs-tiny);
    line-height: 1.1;
    text-align: center;
    font-weight: 700;
  }
  .m-tags {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    font-weight: 700;
    white-space: nowrap;
  }
  .picked {
    font-size: var(--fs-tiny);
    font-weight: 700;
    color: var(--ink-soft);
  }

  /* ---------- shelf ---------- */
  .shelf-label {
    margin: 0;
    text-align: center;
    font-family: var(--font-heading);
    font-weight: 500;
  }
  .shelf {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }
  .show {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 150px;
    min-height: 116px;
    padding: 10px 8px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .show:hover {
    transform: translateY(-3px);
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .show.chosen {
    border-color: var(--mint);
  }
  .show.same {
    border-color: color-mix(in srgb, var(--accent) 55%, var(--line));
    background: color-mix(in srgb, var(--accent) 8%, var(--surface));
  }
  .show.shake {
    animation: wiggle 0.45s ease;
    border-color: var(--rose);
  }
  .s-emoji {
    font-size: 40px;
  }
  .s-title {
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--fs-small);
    line-height: 1.15;
    text-align: center;
  }
  .tags {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .tag {
    padding: 1px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
    font-weight: 700;
  }

  /* ---------- bubble mode ---------- */
  .watched {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 52px;
    padding: 6px 14px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--pop-sm);
    flex-wrap: wrap;
  }
  .w-label {
    font-family: var(--font-heading);
    font-weight: 600;
    margin-right: 6px;
  }
  .w-tile {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: var(--surface-2);
    font-size: 24px;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .w-none {
    color: var(--ink-faint);
  }
  .shelf-wrap {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 18px 18px;
    border: 3px dashed var(--ink-faint);
    border-radius: var(--radius-lg);
    background: var(--surface-2);
    transition:
      border-radius var(--dur-slow) var(--ease-out),
      box-shadow var(--dur-slow) var(--ease-out),
      background var(--dur-slow);
  }
  .shelf-wrap.bubble {
    border: 3px solid color-mix(in srgb, var(--sky) 70%, transparent);
    border-radius: 90px;
    background:
      radial-gradient(120% 140% at 20% 10%, color-mix(in srgb, white 35%, transparent), transparent 40%),
      radial-gradient(90% 120% at 85% 90%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 60%),
      color-mix(in srgb, var(--sky) 14%, var(--surface-2));
    box-shadow:
      inset 0 0 40px color-mix(in srgb, var(--sky) 35%, transparent),
      0 0 0 6px color-mix(in srgb, var(--accent) 14%, transparent);
  }
  .shelf-wrap.popping {
    animation: wiggle 0.4s ease;
  }
  .shelf-title {
    font-family: var(--font-heading);
    font-weight: 600;
    text-align: center;
  }
  .bubble-tag {
    position: absolute;
    top: -18px;
    right: 40px;
    padding: 4px 14px;
    border-radius: var(--radius-pill);
    background: var(--sky);
    color: #06283a;
    font-family: var(--font-heading);
    font-weight: 600;
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .pop-word {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-family: var(--font-heading);
    font-size: 64px;
    font-weight: 700;
    color: color-mix(in srgb, var(--accent) var(--text-keep), var(--text-mix));
    pointer-events: none;
    animation: pop-in var(--dur) var(--ease-spring) both;
    text-shadow: 0 4px 0 var(--surface);
  }
  .controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    flex-wrap: wrap;
  }
  .controls :global(.glow) {
    box-shadow:
      0 5px 0 var(--sun-deep),
      0 0 0 6px color-mix(in srgb, var(--sun) 35%, transparent);
  }
  .pops {
    font-size: var(--fs-small);
  }

  /* ---------- Bit ---------- */
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 18px 8px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--pop-sm);
    align-self: center;
    max-width: 820px;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }

  /* iPad held upright: one friend per row. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .friends {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
