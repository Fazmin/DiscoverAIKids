<!--
  Skill Map (Lab 16). The student builds a personal learning path in four short steps:
  1 pick what they're into (1–3 interests), 2 choose skills to grow (suggested ones are
  marked; any can be chosen), 3 pick a first step for each skill, 4 see the finished
  map: interests → skills and first steps → roles to explore. The map can be printed
  (printPage, with a print stylesheet that prints only the map). Nothing personal is
  asked for. Done when the map is shown; choices can be changed afterwards.

  props: {
    interests: [{ id, text, emoji, skills: [skill ids], roles: [string] }],
    skills: [{ id, text, emoji, why, steps: [string] }],
    everyone?: string,                        // a skill id suggested to everyone
    minSkills?: number (3), maxSkills?: number (5), maxInterests?: number (3)
  }
  metrics: { interests, skills, steps }
-->
<script lang="ts">
  import { printPage } from '$lib/print';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { rolesFor, suggestedSkills, type Interest, type Skill } from '$lib/sims/careers';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const interests: Interest[] = props.interests ?? [];
  // svelte-ignore state_referenced_locally
  const skills: Skill[] = props.skills ?? [];
  // svelte-ignore state_referenced_locally
  const everyone: string | undefined = props.everyone;
  // svelte-ignore state_referenced_locally
  const minSkills: number = props.minSkills ?? 3;
  // svelte-ignore state_referenced_locally
  const maxSkills: number = props.maxSkills ?? 5;
  // svelte-ignore state_referenced_locally
  const maxInterests: number = props.maxInterests ?? 3;
  const STAGES = ['Interests', 'Skills', 'First steps', 'My map'];

  let stage = $state(0);
  let mine = $state<string[]>([]);
  let chosen = $state<string[]>([]);
  let steps = $state<Record<string, number>>({});
  let message = $state({ mood: 'talk', text: `What are you into? Pick up to ${maxInterests}. There are no wrong answers.` });

  const suggested = $derived(suggestedSkills(interests, mine, everyone));
  const roles = $derived(rolesFor(interests, mine));
  const skill = (id: string) => skills.find((s) => s.id === id)!;
  const interest = (id: string) => interests.find((s) => s.id === id)!;
  const stepsDone = $derived(chosen.filter((id) => steps[id] !== undefined).length);

  function hint(text: string) {
    sfx.soft();
    message = { mood: 'think', text };
  }

  function toggleInterest(id: string) {
    if (mine.includes(id)) mine = mine.filter((x) => x !== id);
    else if (mine.length >= maxInterests) return hint(`You can pick up to ${maxInterests}. Tap one again to swap it.`);
    else mine = [...mine, id];
    sfx.pop();
  }

  function toggleSkill(id: string) {
    if (chosen.includes(id)) chosen = chosen.filter((x) => x !== id);
    else if (chosen.length >= maxSkills) return hint(`Up to ${maxSkills} skills keeps your path doable. Remove one to swap.`);
    else chosen = [...chosen, id];
    sfx.pop();
  }

  function pickStep(id: string, i: number) {
    steps[id] = i;
    sfx.pop();
  }

  function go(to: number) {
    if (to === 1 && mine.length === 0) return hint('Pick at least one interest first.');
    if (to === 2 && chosen.length < minSkills) return hint(`Choose at least ${minSkills} skills to grow.`);
    if (to === 3 && stepsDone < chosen.length) return hint('Pick a first step for every skill on your list.');
    stage = to;
    sfx.pop();
    if (to === 1) message = { mood: 'talk', text: `Skills marked ★ match your interests, but any skill can go on your map. Pick ${minSkills} to ${maxSkills}.` };
    if (to === 2) message = { mood: 'talk', text: 'Small and doable beats big and scary. Pick one first step for each skill.' };
    if (to === 3) {
      sfx.fanfare();
      message = { mood: 'cheer', text: 'Here’s your map! It’s a plan, not a promise: change it whenever your interests change.' };
      oncomplete({ interests: mine.length, skills: chosen.length, steps: stepsDone });
    }
  }

  /** Moves the printable copy to the end of <body>, so the print stylesheet can print it alone. */
  function toBody(node: HTMLElement) {
    document.body.appendChild(node);
    return () => node.remove();
  }
</script>

<div class="sm tier-{tier}">
  <ol class="stages" aria-label="Steps">
    {#each STAGES as s, i}
      <li class={['st', { now: stage === i, past: stage > i }]} aria-current={stage === i ? 'step' : undefined}>
        <span class="st-n mono">{stage > i ? '✓' : i + 1}</span> {s}
      </li>
    {/each}
  </ol>

  {#if stage === 0}
    <div class="tiles four">
      {#each interests as it (it.id)}
        <button class={['tile interest', { on: mine.includes(it.id) }]} type="button" aria-pressed={mine.includes(it.id)} onclick={() => toggleInterest(it.id)}>
          <span class="t-emoji emoji" aria-hidden="true">{it.emoji}</span>
          <span class="t-name">{it.text}</span>
        </button>
      {/each}
    </div>
    <div class="foot">
      <span class="mono count">{mine.length} of up to {maxInterests} picked</span>
      <Button class="go-skills" onclick={() => go(1)}>Next: skills →</Button>
    </div>
  {:else if stage === 1}
    <div class="tiles four">
      {#each skills as sk (sk.id)}
        <button class={['tile skill', { on: chosen.includes(sk.id) }]} type="button" aria-pressed={chosen.includes(sk.id)} onclick={() => toggleSkill(sk.id)}>
          <span class="t-top">
            <span class="t-emoji small emoji" aria-hidden="true">{sk.emoji}</span>
            <span class="t-name">{sk.text}</span>
            {#if suggested.has(sk.id)}<span class="star" title="Suggested for you">★<span class="visually-hidden"> suggested</span></span>{/if}
          </span>
          {#if sk.why}<span class="t-why">{sk.why}</span>{/if}
        </button>
      {/each}
    </div>
    <div class="foot">
      <Button variant="ghost" onclick={() => go(0)}>← Back</Button>
      <span class="mono count">{chosen.length} chosen ({minSkills}–{maxSkills})</span>
      <Button class="go-steps" onclick={() => go(2)}>Next: first steps →</Button>
    </div>
  {:else if stage === 2}
    <div class="step-rows">
      {#each chosen as id (id)}
        {const sk = $derived(skill(id))}
        <div class="row" role="radiogroup" aria-label="First step for {sk.text}">
          <span class="r-name"><span class="emoji" aria-hidden="true">{sk.emoji}</span> {sk.text}</span>
          {#each sk.steps as st, i}
            <button class={['opt', { on: steps[id] === i }]} type="button" role="radio" aria-checked={steps[id] === i} onclick={() => pickStep(id, i)}>{st}</button>
          {/each}
        </div>
      {/each}
    </div>
    <div class="foot">
      <Button variant="ghost" onclick={() => go(1)}>← Back</Button>
      <span class="mono count">{stepsDone} of {chosen.length} first steps</span>
      <Button class="go-map" onclick={() => go(3)}>Make my map →</Button>
    </div>
  {:else}
    <div class="map card" aria-label="My skill map">
      <section class="m-col">
        <span class="eyebrow">I’m into</span>
        <ul class="chips">
          {#each mine as id (id)}
            <li class="chip"><span class="emoji" aria-hidden="true">{interest(id).emoji}</span> {interest(id).text}</li>
          {/each}
        </ul>
      </section>
      <span class="arrow" aria-hidden="true">➜</span>
      <section class="m-col wide">
        <span class="eyebrow">Skills I’ll grow, and my first step</span>
        <ul class="path">
          {#each chosen as id (id)}
            {const sk = $derived(skill(id))}
            <li>
              <span class="p-skill"><span class="emoji" aria-hidden="true">{sk.emoji}</span> {sk.text}</span>
              <span class="p-step">{sk.steps[steps[id] ?? 0]}</span>
            </li>
          {/each}
        </ul>
      </section>
      <span class="arrow" aria-hidden="true">➜</span>
      <section class="m-col">
        <span class="eyebrow">Roles to explore</span>
        <ul class="chips">
          {#each roles as r (r)}
            <li class="chip role">{r}</li>
          {/each}
        </ul>
      </section>
    </div>
    <div class="foot">
      <Button variant="ghost" class="edit-map" onclick={() => go(0)}>← Change my choices</Button>
      <Button class="print" onclick={printPage}><Icon name="print" size={20} /> Print my map</Button>
    </div>

    <!-- Printed instead of the app (see the print styles below); hidden on screen. -->
    <div class="print-holder">
      <div class="skillmap-sheet" {@attach toBody}>
        <h1>My AI Skill Map</h1>
        <p class="sheet-sub">A learning path I made in Discover AI Kids. I can change it any time.</p>
        <h2>I’m into</h2>
        <p>{mine.map((id) => interest(id).text).join(' · ')}</p>
        <h2>Skills I’ll grow, and my first step</h2>
        <table>
          <tbody>
            {#each chosen as id (id)}
              {const sk = $derived(skill(id))}
              <tr>
                <th scope="row">{sk.text}</th>
                <td>{sk.steps[steps[id] ?? 0]}</td>
                <td class="tick-box">☐ started</td>
              </tr>
            {/each}
          </tbody>
        </table>
        <h2>Roles to explore</h2>
        <p>{roles.join(' · ')}</p>
      </div>
    </div>
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p>{message.text}</p>
  </div>
</div>

<style>
  .sm {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
  }
  .stages {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    gap: 8px;
  }
  .st {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 14px 4px 4px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    color: var(--ink-soft);
    font-size: var(--fs-small);
    font-weight: 600;
  }
  .st-n {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--surface);
    font-size: 13px;
  }
  .st.now {
    background: var(--primary);
    color: var(--primary-ink);
  }
  .st.now .st-n {
    color: var(--ink);
  }
  .st.past .st-n {
    background: var(--mint-soft);
    color: var(--mint-ink);
  }
  :global([data-theme='dark']) .st.past .st-n {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .tiles {
    display: grid;
    gap: 10px;
  }
  .tiles.four {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .tile {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    min-height: 88px;
    padding: 12px 14px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius);
    background: var(--surface);
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--dur-fast),
      background var(--dur-fast);
  }
  .tile:hover {
    border-color: var(--primary);
  }
  .tile.on {
    border: 2px solid var(--primary);
    background: var(--primary-soft);
    padding: 11px 13px;
  }
  .t-emoji {
    font-size: 30px;
  }
  .t-emoji.small {
    font-size: 22px;
  }
  .t-top {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
  }
  .t-name {
    font-weight: 700;
    line-height: 1.25;
  }
  .star {
    margin-left: auto;
    color: var(--sun-deep);
    font-size: 18px;
  }
  .t-why {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    line-height: 1.35;
  }
  .foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .count {
    margin-left: auto;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .step-rows {
    display: grid;
    gap: 6px;
  }
  .row {
    display: grid;
    grid-template-columns: 170px repeat(3, minmax(0, 1fr));
    gap: 8px;
    align-items: stretch;
  }
  .r-name {
    display: flex;
    align-items: center;
    gap: 6px;
    font-weight: 700;
    font-size: var(--fs-small);
  }
  .opt {
    min-height: 46px;
    padding: 4px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface);
    font-size: var(--fs-tiny);
    line-height: 1.3;
    text-align: left;
    cursor: pointer;
  }
  .opt:hover {
    border-color: var(--primary);
  }
  .opt.on {
    border: 2px solid var(--primary);
    background: var(--primary-soft);
    padding: 3px 9px;
  }
  .map {
    display: grid;
    grid-template-columns: minmax(0, 0.8fr) auto minmax(0, 1.7fr) auto minmax(0, 0.8fr);
    gap: 12px;
    align-items: start;
    padding: 16px 18px;
    border-top: 5px solid var(--accent);
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .m-col .eyebrow {
    display: block;
    margin: 0 0 8px;
  }
  .arrow {
    align-self: center;
    font-size: 24px;
    color: var(--ink-faint);
  }
  .chips {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .chips .chip {
    white-space: normal;
    color: var(--ink);
  }
  .chip.role {
    background: color-mix(in srgb, var(--accent) 18%, var(--surface));
  }
  .path {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 6px;
  }
  .path li {
    display: grid;
    grid-template-columns: 150px 1fr;
    gap: 10px;
    align-items: center;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .p-skill {
    font-weight: 700;
    font-size: var(--fs-small);
  }
  .p-step {
    font-size: var(--fs-small);
    line-height: 1.3;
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
    margin: 0;
    font-size: var(--fs-small);
  }

  /* ---- the printable copy: moved to <body>, hidden on screen, the only thing printed */
  .print-holder {
    display: none;
  }
  .skillmap-sheet {
    display: none;
    color: #1e2245;
    background: #ffffff;
    font-family: var(--font-body);
    font-size: 13pt;
    line-height: 1.45;
  }
  .skillmap-sheet h1 {
    margin: 0 0 4px;
    font-size: 24pt;
  }
  .skillmap-sheet h2 {
    margin: 18px 0 6px;
    font-size: 15pt;
    border-bottom: 2px solid #0f766e;
    padding-bottom: 2px;
  }
  .skillmap-sheet p {
    margin: 0;
  }
  .sheet-sub {
    color: #565b7e;
  }
  .skillmap-sheet table {
    width: 100%;
    border-collapse: collapse;
  }
  .skillmap-sheet th,
  .skillmap-sheet td {
    padding: 8px 10px;
    border: 1px solid #c9cde0;
    text-align: left;
    vertical-align: top;
  }
  .skillmap-sheet th {
    width: 28%;
  }
  .tick-box {
    width: 16%;
    color: #565b7e;
    white-space: nowrap;
  }
  @media print {
    :global(body:has(> .skillmap-sheet) > :not(.skillmap-sheet)) {
      display: none !important;
    }
    :global(body:has(> .skillmap-sheet)) {
      background: #ffffff !important;
    }
    .skillmap-sheet {
      display: block;
      padding: 8mm;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .stages {
      flex-wrap: wrap;
    }
    .tiles.four {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .row,
    .map,
    .path li {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
