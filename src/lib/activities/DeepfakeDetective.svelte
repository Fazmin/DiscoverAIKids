<!--
  Deepfake Detective (Lab 9). A set of media cards (photos, a voice message, a news clip,
  digital art), drawn in code. Each shows what it claims and what you notice by looking;
  the student can also check the source, the content credentials and other reports.
  Then they mark the evidence that convinced them and judge: "Checks out", "Fake or
  misleading" or "Can't tell yet". The lesson: looks can fool you either way, so where
  something came from (provenance) matters most. A wrong verdict gets a hint and another
  try; a right one gets the reason, plus a note if the strongest evidence was elsewhere.
  Done when every card has been judged correctly.

  props: {
    cards: [{ id, kind: 'photo' | 'voice' | 'clip' | 'art', art: 'hail' | 'leopard' | 'voice' | 'astro-cat' | 'mayor' | 'flood',
              claim, looks, source, credentials, reports,
              answer: 'real' | 'fake' | 'unsure', key: ('looks' | 'source' | 'credentials' | 'reports')[], hint, explain }]
  }
  metrics: { cards, firstTry, sourceChecks, strongEvidence }
    // sourceChecks: cards where the student checked any provenance before their first verdict
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { PROVENANCE, judge, type Evidence, type MediaCard, type Verdict } from '$lib/sims/provenance';
  import { sfx } from '$lib/sound';
  import Art from './parts/DeepfakeDetective-Art.svelte';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const cards: MediaCard[] = Array.isArray(props.cards) ? props.cards : [];

  const KIND: Record<string, string> = { photo: '📷 Photo', voice: '🎙️ Voice message', clip: '📺 News clip', art: '🎨 Digital art' };
  const ROWS: { key: Exclude<Evidence, 'looks'>; icon: string; ask: string; title: string }[] = [
    { key: 'source', icon: '👤', ask: 'Who posted it?', title: 'Source' },
    { key: 'credentials', icon: '🧾', ask: 'Check content credentials', title: 'Content credentials' },
    { key: 'reports', icon: '🌐', ask: 'Search for other reports', title: 'Other reports' },
  ];
  const VERDICTS: { v: Verdict; text: string }[] = [
    { v: 'real', text: '✓ Checks out' },
    { v: 'fake', text: '✗ Fake or misleading' },
    { v: 'unsure', text: "? Can't tell yet" },
  ];
  const NAMES: Record<Evidence, string> = { looks: 'how it looks', source: 'who posted it', credentials: 'the content credentials', reports: 'other reports' };

  let index = $state(0);
  let revealed = $state<Evidence[]>(['looks']);
  let picked = $state<Evidence[]>([]);
  let verdict = $state<Verdict | null>(null);
  let solved = $state(false);
  let tries = 0;
  let line = $state('Look at the card, check where it came from, then mark the evidence that convinced you.');
  let mood = $state('talk');
  let firstTry = 0;
  let sourceChecks = 0;
  let strongEvidence = 0;
  let checkedBeforeVerdict = false;
  let done = $state(false);

  const card = $derived(cards[index]);
  const isLast = $derived(index >= cards.length - 1);
  const canCheck = $derived(!solved && !!verdict && picked.length > 0);

  function reveal(k: Evidence) {
    if (revealed.includes(k)) return;
    revealed = [...revealed, k];
    if (PROVENANCE.includes(k) && tries === 0) checkedBeforeVerdict = true;
    sfx.pop();
  }

  function toggle(k: Evidence) {
    if (solved) return;
    picked = picked.includes(k) ? picked.filter((p) => p !== k) : [...picked, k];
    sfx.pop();
  }

  function choose(v: Verdict) {
    if (solved) return;
    verdict = v;
    sfx.pop();
  }

  function check() {
    const j = judge(card, verdict, picked, revealed);
    if (!j.ok && j.reason !== 'wrong') {
      line = j.reason === 'no-verdict' ? 'Choose a verdict first.' : 'Mark at least one piece of evidence that convinced you.';
      mood = 'think';
      return;
    }
    tries += 1;
    if (!j.ok) {
      mood = 'oops';
      const unchecked = j.unchecked.filter((k) => k !== 'looks');
      line = `Not quite. ${card.hint}${unchecked.length ? ` You haven't checked ${unchecked.map((k) => NAMES[k]).join(' or ')} yet.` : ''}`;
      sfx.soft();
      return;
    }
    solved = true;
    if (tries === 1) firstTry += 1;
    if (checkedBeforeVerdict) sourceChecks += 1;
    if (j.strongEvidence) strongEvidence += 1;
    mood = 'cheer';
    const keyNames = card.key.map((k) => NAMES[k]).join(' and ');
    line = `${card.explain} ${j.strongEvidence ? 'Good reasoning: you used the strongest evidence here.' : `Right call! The strongest evidence here was ${keyNames}.`}`;
    sfx.chime();
    if (isLast && !done) {
      done = true;
      sfx.fanfare();
      oncomplete({ cards: cards.length, firstTry, sourceChecks, strongEvidence });
    }
  }

  function nextCard() {
    if (isLast) return;
    index += 1;
    revealed = ['looks'];
    picked = [];
    verdict = null;
    solved = false;
    tries = 0;
    checkedBeforeVerdict = false;
    mood = 'talk';
    line = 'New card. What does it claim, and where did it come from?';
    sfx.pop();
  }
</script>

{#if card}
  <div class="dd" data-card={index} data-solved={solved ? 'yes' : 'no'} data-done={done ? 'yes' : 'no'}>
    <section class="card media">
      <div class="media-head">
        <span class="chip kind">{KIND[card.kind] ?? card.kind}</span>
        <span class="mono count">card {index + 1} of {cards.length}</span>
      </div>
      {#key card.id}
        <div class="art fade-up"><Art art={card.art} label={card.claim} /></div>
      {/key}
      <blockquote class="claim">“{card.claim}”</blockquote>
    </section>

    <section class="side">
      <div class="card panel evidence">
        <div class={['ev', 'ev-looks', { picked: picked.includes('looks') }]}>
          <div class="ev-text">
            <p class="ev-title">🔍 What you notice</p>
            <p class="ev-body">{card.looks}</p>
          </div>
          <button class={['convince', { on: picked.includes('looks') }]} aria-pressed={picked.includes('looks')} disabled={solved} onclick={() => toggle('looks')}>{picked.includes('looks') ? '✓ Convinced me' : 'Convinced me?'}</button>
        </div>
        {#each ROWS as row}
          {#if revealed.includes(row.key)}
            <div class={['ev', `ev-${row.key}`, { picked: picked.includes(row.key) }]}>
              <div class="ev-text">
                <p class="ev-title">{row.icon} {row.title}</p>
                <p class="ev-body">{card[row.key]}</p>
              </div>
              <button class={['convince', { on: picked.includes(row.key) }]} aria-pressed={picked.includes(row.key)} disabled={solved} onclick={() => toggle(row.key)}>{picked.includes(row.key) ? '✓ Convinced me' : 'Convinced me?'}</button>
            </div>
          {:else}
            <button class={['reveal', `reveal-${row.key}`]} onclick={() => reveal(row.key)}>{row.icon} {row.ask}</button>
          {/if}
        {/each}
      </div>

      <div class="verdicts" role="radiogroup" aria-label="Your verdict: is it what it claims to be?">
        {#each VERDICTS as v}
          <button class={['verdict', `v-${v.v}`, { on: verdict === v.v }]} role="radio" aria-checked={verdict === v.v} disabled={solved} onclick={() => choose(v.v)}>{v.text}</button>
        {/each}
      </div>

      <div class="status">
        <Bit size={tier === 1 ? 70 : 54} {mood} color={avatarColor} upgraded={tier === 2} />
        <p class="line" aria-live="polite">{line}</p>
        <div class="act">
          {#if solved && !isLast}
            <Button class="next-card" onclick={nextCard}>Next card ▶</Button>
          {:else if !solved}
            <Button class="check-btn" onclick={check} disabled={!canCheck}>Check my answer</Button>
          {/if}
        </div>
      </div>
    </section>
  </div>
{:else}
  <p>No cards to judge.</p>
{/if}

<style>
  .dd {
    display: grid;
    grid-template-columns: minmax(0, 0.78fr) minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }
  .media {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .media-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .kind {
    font-size: var(--fs-tiny);
  }
  .count {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .claim {
    margin: 0;
    font-family: var(--font-heading);
    font-size: var(--fs-small);
    line-height: 1.35;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .evidence {
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .ev {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .ev.picked {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, var(--surface));
  }
  .ev-text p {
    margin: 0;
  }
  .ev-title {
    font-size: var(--fs-tiny);
    font-weight: 700;
  }
  .ev-body {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    line-height: 1.35;
  }
  .reveal,
  .convince,
  .verdict {
    min-height: 44px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface-2);
    color: var(--ink);
    cursor: pointer;
    font-size: var(--fs-small);
  }
  .reveal {
    text-align: left;
    padding: 0 12px;
    border-style: dashed;
  }
  .reveal:hover,
  .convince:hover:not(:disabled),
  .verdict:hover:not(:disabled) {
    border-color: var(--accent);
  }
  .convince {
    padding: 0 10px;
    font-size: var(--fs-tiny);
    white-space: nowrap;
  }
  .convince.on {
    background: var(--accent);
    border-color: var(--accent);
    color: #1e2245;
    font-weight: 700;
  }
  .convince:disabled,
  .verdict:disabled {
    cursor: default;
  }
  .verdicts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .verdict {
    padding: 0 8px;
    font-weight: 600;
  }
  .verdict.on {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .status {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 12px;
  }
  .line {
    margin: 0;
    font-size: var(--fs-small);
  }

  /* iPad held upright: the card above the evidence. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .dd {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .status {
      grid-template-columns: auto minmax(0, 1fr);
    }
    .status > :nth-child(3) {
      grid-column: 1 / -1;
    }
  }
</style>
