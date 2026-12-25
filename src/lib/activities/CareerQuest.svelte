<!--
  Career Quest (Lab 16). A run of "day in the life" cards: each shows a realistic
  situation on an AI team and a few things you could do. Every choice is fine; each
  one is the everyday work of a particular role, which Bit names. After the last card
  the student sees the roles that best match their choices and can read an honest,
  kid-level description of every role. Done when the matches are shown.

  props: {
    roles: [{ id, title, emoji, text, day, paths }],      // title pluralises with "s"; text starts "They …"
    cards: [{ emoji, scene, choices: [{ text, role }] }]   // role = a role id
  }
  metrics: { cards, matched, explored }   // matched = roles picked at least once; explored = role descriptions opened
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { rankRoles, type QuestCard } from '$lib/sims/careers';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Role = { id: string; title: string; emoji?: string; text: string; day?: string; paths?: string };

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const roles: Role[] = props.roles ?? [];
  // svelte-ignore state_referenced_locally
  const cards: QuestCard[] = props.cards ?? [];
  const roleIds = roles.map((r) => r.id);
  const roleById = (id: string) => roles.find((r) => r.id === id);

  let index = $state(0);
  let picks = $state<(number | null)[]>(cards.map(() => null));
  let showing = $state(false);
  let detail = $state<string | null>(null);
  let explored = $state<string[]>([]);
  let reported = 0;
  let message = $state({ mood: 'talk', text: 'Imagine it’s your workday. Pick the task you’d most enjoy. Every choice is a real part of someone’s job.' });

  const card = $derived(cards[index]);
  const picked = $derived(picks[index]);
  const ranking = $derived(rankRoles(cards, picks, roleIds));
  const top = $derived(ranking.slice(0, 3));
  const role = $derived(detail ? roleById(detail) : undefined);

  function choose(i: number) {
    if (picked !== null) return;
    picks[index] = i;
    sfx.chime();
    const r = roleById(card.choices[i].role);
    message = { mood: 'cheer', text: r ? `${r.title}s do this kind of work. ${firstSentence(r.text)}` : 'Good choice.' };
  }

  function firstSentence(t: string) {
    const m = t.match(/^[^.!?]+[.!?]/);
    return m ? m[0] : t;
  }

  function nextCard() {
    if (index < cards.length - 1) {
      index += 1;
      sfx.pop();
      message = { mood: 'talk', text: `Day ${index + 1}. What would you do?` };
      return;
    }
    showResults();
  }

  function showResults() {
    showing = true;
    sfx.fanfare();
    detail = top[0]?.id ?? roles[0]?.id ?? null;
    if (detail && !explored.includes(detail)) explored = [...explored, detail];
    message = {
      mood: 'cheer',
      text: 'Here are the roles your choices matched. It’s a starting point, not a label: interests change, and many people move between roles.',
    };
    report();
  }

  /** Reports when the matches first appear, and again once every role has been read (for the badge). */
  function report() {
    if (reported > 0 && explored.length < roles.length) return;
    if (explored.length <= reported) return;
    reported = explored.length;
    oncomplete({ cards: picks.filter((p) => p !== null).length, matched: ranking.length, explored: explored.length });
  }

  function openRole(id: string) {
    detail = id;
    sfx.pop();
    if (!explored.includes(id)) {
      explored = [...explored, id];
      if (explored.length === roles.length) message = { mood: 'cheer', text: `You’ve read about all ${roles.length} roles. Which surprised you most?` };
      report();
    }
  }

  function again() {
    index = 0;
    picks = cards.map(() => null);
    showing = false;
    sfx.pop();
    message = { mood: 'talk', text: 'New run! Try choosing differently and see which roles come up.' };
  }
</script>

<div class="cq tier-{tier}">
  {#if !showing}
    <div class="progress" aria-label="Day {index + 1} of {cards.length}">
      {#each cards as _, i}
        <span class={['dot', { now: i === index, done: picks[i] !== null }]}></span>
      {/each}
      <span class="mono day">Day {index + 1} of {cards.length}</span>
    </div>

    {#key index}
      <article class="scene card">
        <span class="s-emoji emoji" aria-hidden="true">{card.emoji ?? '💼'}</span>
        <p class="s-text">{card.scene}</p>
      </article>
    {/key}

    <div class="choices">
      {#each card.choices as c, i}
        {const r = $derived(roleById(c.role))}
        <button
          class={['choice', { picked: picked === i, faded: picked !== null && picked !== i }]}
          type="button"
          aria-pressed={picked === i}
          disabled={picked !== null && picked !== i}
          onclick={() => choose(i)}
        >
          <span class="c-text">{c.text}</span>
          {#if picked === i && r}<span class="role-tag chip"><span class="emoji" aria-hidden="true">{r.emoji}</span> {r.title}</span>{/if}
        </button>
      {/each}
    </div>

    <div class="foot">
      {#if picked !== null}
        <Button class={index < cards.length - 1 ? 'next-card' : 'see-results'} onclick={nextCard}>
          {index < cards.length - 1 ? 'Next day →' : 'See my matches →'}
        </Button>
      {/if}
    </div>
  {:else}
    <div class="results">
      <section class="matches card">
        <span class="eyebrow">Your closest matches</span>
        <ul>
          {#each top as m (m.id)}
            {const r = $derived(roleById(m.id))}
            <li>
              <button class={['match', { on: detail === m.id }]} type="button" onclick={() => openRole(m.id)}>
                <span class="emoji m-emoji" aria-hidden="true">{r?.emoji}</span>
                <span class="m-body">
                  <span class="m-title">{r?.title}</span>
                  <span class="bar" aria-hidden="true"><span style="width: {(m.points / cards.length) * 100}%"></span></span>
                </span>
                <span class="mono pts">{m.points} of {cards.length}</span>
              </button>
            </li>
          {/each}
        </ul>
      </section>

      {#if role}
        {#key role.id}
          <article class="detail card">
            <header>
              <span class="emoji d-emoji" aria-hidden="true">{role.emoji}</span>
              <h3>{role.title}</h3>
            </header>
            <p class="d-text">{role.text}</p>
            {#if role.day}<p class="d-row"><b>A day might include:</b> {role.day}</p>{/if}
            {#if role.paths}<p class="d-row"><b>Ways in:</b> {role.paths}</p>{/if}
          </article>
        {/key}
      {/if}
      <section class="all">
        <span class="eyebrow">All {roles.length} roles <span class="mono">({explored.length} read)</span></span>
        <div class="tabs">
          {#each roles as r (r.id)}
            <button
              class={['role-tab', { on: detail === r.id, seen: explored.includes(r.id) }]}
              type="button"
              aria-pressed={detail === r.id}
              onclick={() => openRole(r.id)}
            >
              <span class="emoji t-emoji" aria-hidden="true">{r.emoji}</span>
              <span class="t-title">{r.title}</span>
              {#if explored.includes(r.id)}<span class="seen-tick" aria-hidden="true">✓</span><span class="visually-hidden">(read)</span>{/if}
            </button>
          {/each}
        </div>
      </section>
    </div>
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p>{message.text}</p>
    {#if showing}<Button variant="secondary" class="again" onclick={again}>Play again</Button>{/if}
  </div>
</div>

<style>
  .cq {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
  }
  .progress {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--line);
  }
  .dot.done {
    background: color-mix(in srgb, var(--accent) 70%, var(--line));
  }
  .dot.now {
    outline: 3px solid color-mix(in srgb, var(--primary) 60%, transparent);
    outline-offset: 2px;
  }
  .day {
    margin-left: 8px;
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .scene {
    display: flex;
    gap: 18px;
    align-items: center;
    padding: 16px 22px;
    border-left: 6px solid var(--accent);
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .s-emoji {
    font-size: 50px;
  }
  .s-text {
    margin: 0;
    font-size: calc(var(--fs-body) * 1.05);
    line-height: 1.45;
  }
  .choices {
    display: grid;
    gap: 8px;
  }
  .choice {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 54px;
    padding: 8px 18px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    text-align: left;
    font-size: var(--fs-body);
    cursor: pointer;
    transition:
      border-color var(--dur-fast),
      background var(--dur-fast);
  }
  .choice:hover:not(:disabled) {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .choice.picked {
    border: 2px solid var(--primary);
    background: var(--primary-soft);
    padding: 7px 17px;
  }
  .choice:disabled {
    cursor: default;
  }
  .choice.faded {
    opacity: 0.55;
  }
  .role-tag {
    flex: none;
    background: var(--surface);
    color: var(--ink);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .foot {
    display: flex;
    justify-content: flex-end;
    min-height: 46px;
  }
  .results {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
    gap: 16px;
    align-items: start;
  }
  .all {
    grid-column: 1 / -1;
  }
  .matches {
    padding: 12px 14px;
  }
  .matches .eyebrow,
  .all .eyebrow {
    margin: 0;
  }
  .matches ul {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  .match {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 52px;
    padding: 6px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface);
    text-align: left;
    cursor: pointer;
  }
  .match.on {
    border: 2px solid var(--primary);
    padding: 5px 9px;
  }
  .m-emoji {
    font-size: 28px;
  }
  .m-body {
    flex: 1;
    display: grid;
    gap: 4px;
  }
  .m-title {
    font-weight: 700;
  }
  .bar {
    height: 8px;
    border-radius: 8px;
    background: var(--line);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--primary);
    border-radius: inherit;
  }
  .pts {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    white-space: nowrap;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 6px;
  }
  .role-tab {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 4px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface);
    text-align: left;
    cursor: pointer;
  }
  .t-emoji {
    font-size: 20px;
  }
  .t-title {
    font-size: var(--fs-tiny);
    font-weight: 600;
    line-height: 1.2;
  }
  .role-tab.on {
    border: 2px solid var(--primary);
    background: var(--primary-soft);
  }
  .seen-tick {
    position: absolute;
    right: -5px;
    top: -5px;
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: var(--mint);
    color: var(--mint-ink);
    font-size: 11px;
    font-weight: 800;
  }
  .detail {
    padding: 16px 20px;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .detail header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 6px;
  }
  .d-emoji {
    font-size: 36px;
  }
  .detail h3 {
    margin: 0;
  }
  .d-text {
    margin: 0 0 8px;
    line-height: 1.45;
  }
  .d-row {
    margin: 0 0 6px;
    font-size: var(--fs-small);
    line-height: 1.4;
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
    .results {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
