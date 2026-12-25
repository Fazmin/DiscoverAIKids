<!--
  Stakeholder role-play (Lab 13). A school is deciding whether to use an AI tool. The
  student hears every stakeholder and gives each one's main concern a weight (low,
  medium, high), then picks a recommendation and up to three conditions, and may write
  a condition of their own (kept in memory only, never saved). Finally they see whose
  main concern the plan answers. There is no single right answer: several different
  plans answer everyone. Done once every voice is weighed and a plan is checked.

  props: {
    scenario: { title, icon, text },
    stakeholders: [{ id, role, icon, says, concern }],
    options: [{ text, icon, helps: [stakeholder ids], conditions?: false }],   // conditions: false = nothing new to attach them to
    conditions: [{ text, helps: [stakeholder ids] }],
    maxConditions?: number   // default 3
  }
  metrics: { weighed, addressed, stakeholders, conditions, ownIdea, highAddressed }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { answersFor, type Condition, type Option, type Voice } from '$lib/sims/stakeholders';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const scenario: { title: string; icon: string; text: string } = props.scenario ?? { title: '', icon: '🏫', text: '' };
  // svelte-ignore state_referenced_locally
  const voices: Voice[] = props.stakeholders ?? [];
  // svelte-ignore state_referenced_locally
  const options: Option[] = props.options ?? [];
  // svelte-ignore state_referenced_locally
  const conditions: Condition[] = props.conditions ?? [];
  // svelte-ignore state_referenced_locally
  const maxConditions: number = props.maxConditions ?? 3;

  const WEIGHTS = [
    { w: 1, label: 'Low' },
    { w: 2, label: 'Medium' },
    { w: 3, label: 'High' },
  ];

  let stage = $state<1 | 2 | 3>(1);
  let current = $state(0);
  let weights = $state<Record<string, number>>({});
  let option = $state<number | null>(null);
  let chosen = $state<number[]>([]);
  let draft = $state('');
  let own = $state('');
  let best = -1;
  let message = $state({ mood: 'talk', text: 'Hear every voice first. For each person, decide how much weight their main concern deserves.' });

  const voice = $derived(voices[current]);
  const weighed = $derived(voices.filter((v) => weights[v.id]).length);
  const opt = $derived(option === null ? null : options[option]);
  const allowConditions = $derived(opt?.conditions !== false);
  const active = $derived(allowConditions ? chosen : []);

  const answers = (id: string) => answersFor({ stakeholders: voices, options, conditions }, id, option, chosen);
  const answered = $derived(voices.filter((v) => answers(v.id).length > 0));
  const high = $derived(voices.filter((v) => weights[v.id] === 3));
  const highAnswered = $derived(high.filter((v) => answers(v.id).length > 0));

  const dots = (w: number) => '●'.repeat(w) + '○'.repeat(3 - w);
  const nextUnweighed = $derived(voices.findIndex((v, i) => i !== current && !weights[v.id]));

  function choose(i: number) {
    current = i;
    sfx.pop();
  }

  function weigh(w: number) {
    weights = { ...weights, [voice.id]: w };
    sfx.pop();
    const left = voices.filter((v) => !weights[v.id]).length;
    message = left
      ? { mood: 'talk', text: `Noted: ${WEIGHTS[w - 1].label.toLowerCase()} weight for the ${voice.role.toLowerCase()}. ${left} ${left === 1 ? 'voice' : 'voices'} still to hear.` }
      : { mood: 'cheer', text: 'You’ve heard everyone. Now make a recommendation.' };
  }

  function toDecide() {
    stage = 2;
    sfx.pop();
    message = { mood: 'think', text: `Pick a recommendation, then up to ${maxConditions} conditions. Each condition costs time or money, so choose the ones that matter most.` };
  }

  function pickOption(i: number) {
    option = i;
    sfx.pop();
    message =
      options[i].conditions === false
        ? { mood: 'think', text: 'Nothing new is being adopted, so there is nothing to attach conditions to.' }
        : { mood: 'talk', text: 'Good. Which conditions would you attach?' };
  }

  function toggleCondition(i: number) {
    if (chosen.includes(i)) {
      chosen = chosen.filter((x) => x !== i);
      sfx.pop();
      return;
    }
    if (chosen.length >= maxConditions) {
      sfx.soft();
      message = { mood: 'think', text: `That’s ${maxConditions} already. Remove one first: which matters least to you?` };
      return;
    }
    chosen = [...chosen, i];
    sfx.pop();
  }

  function addOwn() {
    const t = draft.trim();
    if (!t) return;
    own = t.slice(0, 140);
    draft = '';
    sfx.chime();
    message = { mood: 'cheer', text: 'Your own idea is in the plan. It stays on this screen and isn’t saved.' };
  }

  function toCheck() {
    if (option === null) return;
    stage = 3;
    const n = answered.length;
    sfx.chime();
    const missing = voices.length - n;
    message =
      missing === 0
        ? { mood: 'cheer', text: 'Your plan answers every main concern. Other plans can too: there is more than one good answer.' }
        : { mood: 'talk', text: `Your plan answers ${n} of ${voices.length} main concerns. That can be a fair choice, as long as you can explain the trade-off to the people left worried.` };
    if (n > best) {
      best = n;
      oncomplete({
        weighed: voices.length,
        addressed: n,
        stakeholders: voices.length,
        conditions: active.length,
        ownIdea: own ? 1 : 0,
        highAddressed: highAnswered.length,
      });
    }
  }

  function change() {
    stage = 2;
    sfx.pop();
    message = { mood: 'think', text: 'Change your recommendation or your conditions, then check again.' };
  }
</script>

<div class={['stake', `tier-${tier}`]}>
  <header class="top">
    <div class="scenario">
      <span class={['emoji', { big: stage === 1 }]} aria-hidden="true">{scenario.icon}</span>
      <div>
        <h3>{scenario.title}</h3>
        {#if stage === 1}<p>{scenario.text}</p>{/if}
      </div>
    </div>
    <ol class="stepper" aria-label="Stages">
      {#each ['Hear everyone', 'Decide', 'Check your plan'] as s, i}
        <li class={{ now: stage === i + 1, past: stage > i + 1 }} aria-current={stage === i + 1 ? 'step' : undefined}><span class="mono">{i + 1}</span> {s}</li>
      {/each}
    </ol>
  </header>

  {#if stage === 1}
    <div class="hear">
      <div class="voices" role="tablist" aria-label="Stakeholders">
        {#each voices as v, i}
          <button class={['voice', { now: i === current, done: !!weights[v.id] }]} role="tab" aria-selected={i === current} data-id={v.id} onclick={() => choose(i)}>
            <span class="emoji" aria-hidden="true">{v.icon}</span>
            <span class="role">{v.role}</span>
            <span class="mono w" aria-label={weights[v.id] ? `weight ${WEIGHTS[weights[v.id] - 1].label}` : 'not weighed yet'}>{weights[v.id] ? dots(weights[v.id]) : '·'}</span>
          </button>
        {/each}
      </div>
      {#key current}
        <div class="card detail" role="tabpanel">
          <div class="who">
            <span class="emoji face" aria-hidden="true">{voice.icon}</span>
            <h3>{voice.role}</h3>
          </div>
          <blockquote>“{voice.says}”</blockquote>
          <p class="concern"><span class="eyebrow">Main concern</span> {voice.concern}</p>
          <div class="weigh">
            <span class="ask">How much weight does this concern deserve?</span>
            <div class="wbtns" role="group" aria-label="Weight for the {voice.role}">
              {#each WEIGHTS as w}
                <button class={['weight', { on: weights[voice.id] === w.w }]} data-w={w.w} aria-pressed={weights[voice.id] === w.w} onclick={() => weigh(w.w)}>
                  <span class="mono" aria-hidden="true">{dots(w.w)}</span>
                  {w.label}
                </button>
              {/each}
            </div>
          </div>
          {#if weights[voice.id] && nextUnweighed >= 0}
            <button class="go next-voice" onclick={() => choose(nextUnweighed)}>Hear the {voices[nextUnweighed].role.toLowerCase()} →</button>
          {/if}
        </div>
      {/key}
    </div>
  {:else if stage === 2}
    <div class="decide">
      <section class="card col">
        <p class="eyebrow">Your recommendation</p>
        <div class="opts" role="radiogroup" aria-label="Recommendation">
          {#each options as o, i}
            <button class={['option', { on: option === i }]} role="radio" aria-checked={option === i} data-i={i} onclick={() => pickOption(i)}>
              <span class="emoji" aria-hidden="true">{o.icon ?? '•'}</span>
              <span>{o.text}</span>
            </button>
          {/each}
        </div>
      </section>
      <section class={['card', 'col', { muted: !allowConditions }]}>
        <p class="eyebrow">Conditions <span class="mono">{active.length}/{maxConditions}</span></p>
        <div class="conds">
          {#each conditions as c, i}
            <button
              class={['cond', { on: active.includes(i) }]}
              role="checkbox"
              aria-checked={active.includes(i)}
              data-i={i}
              disabled={!allowConditions}
              onclick={() => toggleCondition(i)}
            >
              <span class="box" aria-hidden="true">{active.includes(i) ? '✓' : ''}</span>
              <span>{c.text}</span>
            </button>
          {/each}
        </div>
        <form class="own" onsubmit={(e) => { e.preventDefault(); addOwn(); }}>
          <input type="text" bind:value={draft} maxlength="140" placeholder={own ? `Your idea: ${own}` : 'Or write a condition of your own…'} aria-label="A condition of your own" />
          <button type="submit" class="go own-add" disabled={!draft.trim()}>Add</button>
        </form>
      </section>
    </div>
  {:else}
    <div class="check-plan card">
      <p class="plan">
        <span class="eyebrow">Your plan</span>
        <b>{opt?.icon} {opt?.text}</b>
        {#if active.length}<span class="soft">with {active.length} {active.length === 1 ? 'condition' : 'conditions'}</span>{/if}
      </p>
      <ul class="reactions">
        {#each voices as v}
          {const by = $derived(answers(v.id))}
          <li class={['react', { ok: by.length > 0 }]} data-id={v.id}>
            <span class="mark" aria-hidden="true">{by.length ? '✓' : '○'}</span>
            <span class="emoji" aria-hidden="true">{v.icon}</span>
            <span class="role">{v.role} <span class="mono w">{dots(weights[v.id] ?? 0)}</span></span>
            <span class="why">
              {#if by.length}<span class="visually-hidden">Answered.</span> Answered by: {by[0]}{by.length > 1 ? ` (+${by.length - 1})` : ''}
              {:else}<span class="visually-hidden">Not answered.</span> Still worried: {v.concern}{/if}
            </span>
          </li>
        {/each}
      </ul>
      <p class="tally">
        <span class="mono">{answered.length}/{voices.length}</span> main concerns answered{#if high.length}, including <span class="mono">{highAnswered.length}/{high.length}</span> you weighted high{/if}.
        {#if own}<br /><span class="soft">Your own condition, “{own}”: who might it reassure? Talk it through with someone.</span>{/if}
      </p>
    </div>
  {/if}

  <footer class="bottom">
    <div class="say" aria-live="polite">
      <Bit size={54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p>{message.text}</p>
    </div>
    <div class="nav">
      {#if stage === 1}
        <span class="mono count">{weighed}/{voices.length} weighed</span>
        <button class="go primary to-decide" disabled={weighed < voices.length} onclick={toDecide}>Make a decision →</button>
      {:else if stage === 2}
        <button class="go back" onclick={() => { stage = 1; sfx.pop(); }}>← Voices</button>
        <button class="go primary to-check" disabled={option === null} onclick={toCheck}>See how people react →</button>
      {:else}
        <button class="go primary change-plan" onclick={change}>Change my plan</button>
      {/if}
    </div>
  </footer>
</div>

<style>
  .stake {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }
  .scenario {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    max-width: 70ch;
  }
  .scenario h3 {
    margin: 0 0 2px;
    font-size: var(--fs-body);
  }
  .scenario p {
    margin: 0;
    font-size: var(--fs-small);
    color: var(--ink-soft);
    line-height: 1.4;
  }
  .big {
    font-size: 34px;
  }
  .stepper {
    list-style: none;
    margin: 0;
    padding: 4px 0 0;
    display: flex;
    gap: 12px;
    font-size: var(--fs-tiny);
    color: var(--ink-faint);
    white-space: nowrap;
  }
  .stepper .now {
    color: var(--ink);
    font-weight: 700;
  }
  .stepper .past {
    color: var(--ink-soft);
  }
  .stepper .mono {
    display: inline-grid;
    place-items: center;
    width: 1.5em;
    height: 1.5em;
    border-radius: 50%;
    border: 1px solid currentColor;
    margin-right: 4px;
  }
  .hear {
    display: grid;
    grid-template-columns: 250px minmax(0, 1fr);
    gap: 14px;
  }
  .voices {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .voice {
    display: grid;
    grid-template-columns: 1.8em minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    min-height: 46px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    text-align: left;
    cursor: pointer;
  }
  .voice .emoji {
    font-size: 20px;
  }
  .voice.now {
    border-color: var(--primary);
    background: var(--primary-soft);
    font-weight: 700;
  }
  .voice .w {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .voice.done .w {
    color: var(--primary);
  }
  .detail {
    padding: 16px 20px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .who h3 {
    margin: 0;
  }
  .face {
    font-size: 36px;
  }
  blockquote {
    margin: 0;
    padding: 2px 0 2px 14px;
    border-left: 4px solid var(--accent);
    font-size: var(--fs-body);
    line-height: 1.5;
  }
  .concern {
    margin: 0;
    font-size: var(--fs-small);
    display: flex;
    gap: 10px;
    align-items: baseline;
  }
  .concern .eyebrow {
    white-space: nowrap;
  }
  .weigh {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .ask {
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .wbtns {
    display: flex;
    gap: 6px;
  }
  .weight {
    min-height: 44px;
    min-width: 92px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    cursor: pointer;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    line-height: 1.1;
  }
  .weight .mono {
    font-size: var(--fs-tiny);
    letter-spacing: 0.1em;
  }
  .weight.on,
  .option.on,
  .cond.on {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .go {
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
  .go.primary {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--primary-ink);
  }
  .go:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .next-voice {
    align-self: flex-start;
  }
  .decide {
    display: grid;
    grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.25fr);
    gap: 14px;
  }
  .col {
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .col .eyebrow {
    margin: 0;
    display: flex;
    justify-content: space-between;
  }
  .col.muted .conds {
    opacity: 0.5;
  }
  .opts {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .conds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .option,
  .cond {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    padding: 4px 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    text-align: left;
    line-height: 1.3;
    cursor: pointer;
  }
  .option .emoji {
    font-size: 20px;
  }
  .cond:disabled {
    cursor: not-allowed;
  }
  .box {
    flex: none;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 6px;
    border: 2px solid var(--ink-faint);
    font-weight: 800;
    color: var(--primary);
  }
  .cond.on .box {
    border-color: var(--primary);
  }
  .own {
    display: flex;
    gap: 6px;
  }
  .own input {
    flex: 1;
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
  }
  .check-plan {
    padding: 12px 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .plan {
    margin: 0;
    display: flex;
    gap: 10px;
    align-items: baseline;
    flex-wrap: wrap;
  }
  .soft {
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .reactions {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .react {
    display: grid;
    grid-template-columns: 1.4em 1.8em 13em minmax(0, 1fr);
    align-items: center;
    gap: 6px;
    min-height: 34px;
    font-size: var(--fs-small);
    border-bottom: 2px solid var(--edge-soft);
  }
  .react .mark {
    font-weight: 800;
    color: var(--ink-faint);
  }
  .react.ok .mark {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .react .w {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .react .why {
    color: var(--ink-soft);
  }
  .react.ok .why {
    color: var(--ink);
  }
  .tally {
    margin: 4px 0 0;
    font-size: var(--fs-small);
  }
  .bottom {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }
  .say {
    display: flex;
    gap: 10px;
    align-items: center;
    max-width: 62ch;
  }
  .say p {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.4;
  }
  .nav {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: none;
  }
  .count {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }

  /* Phones. */
  @media (max-width: 640px) {
    .hear,
    .decide,
    .conds {
      grid-template-columns: minmax(0, 1fr);
    }
    .top,
    .bottom {
      flex-wrap: wrap;
    }
    .react {
      grid-template-columns: 1.4em 1.8em minmax(0, 1fr);
    }
    .react > :nth-child(n + 4) {
      grid-column: 3;
    }
  }
</style>
