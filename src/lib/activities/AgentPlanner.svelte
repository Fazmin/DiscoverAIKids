<!--
  Agent Planner (Lab 14). A scripted, branching simulation of an AI agent (no real
  model, emails or money). The student hands it a goal from their teacher ("plan our
  class picnic for Friday"), chooses which actions need their permission, and runs it.
  They watch each tool call and the world it changes (shared doc, money, emails, files).
  The agent wrongly assumes the next Friday, which is Sports Day; unless a gate or the
  plan review lets the student flag that date, the mistake cascades through every later
  step. Flagging a detail fixes it and the agent replans (the forecast changes, so does
  the booking). Done when a run finishes with the wrong date caught. Run again any time.

  props: {}   (everything is scripted in $lib/sims/agent)
  metrics: { caught, beforeAction, interruptions, harms, runs, clean }
    beforeAction = 1 when the date was caught before any step with side effects ran on it;
    clean = 1 when the date was caught and nothing harmful happened at all.
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import { DATES, GATES, advance, approve, deny, flag, playOut, startRun, summary, type Detail, type GateId, type Run } from '$lib/sims/agent';
  import { sfx } from '$lib/sound';
  import { runner } from './parts/motion';
  import type { ActivityProps } from './types';

  let { tier, avatarColor, oncomplete }: ActivityProps = $props();

  const runs = runner();
  onDestroy(() => runs.stop());
  const cascade = summary(playOut(startRun([])));

  let gates = $state<GateId[]>([]);
  let phase = $state<'setup' | 'running' | 'done'>('setup');
  let run = $state<Run>(startRun([]));
  let runCount = 0;
  let best = -1;
  /** Set when Bit has just said something important, so the next pause doesn't talk over it. */
  let keep = false;
  let message = $state({
    mood: 'talk',
    text: 'Your teacher has a goal for the class agent. Choose which actions need your permission, then run it.',
  });

  const result = $derived(summary(run));
  const pending = $derived(run.pending);
  const pendingDetails = $derived<Detail[]>(pending ? (pending.type === 'plan' ? pending.details : pending.step.details) : []);
  const spent = $derived(run.log.filter((e) => e.status === 'done').reduce((n, e) => n + (e.step.cost ?? 0), 0));
  const emails = $derived(run.log.some((e) => e.status === 'done' && e.step.id === 'email') ? 28 : 0);
  const docEdit = $derived(run.log.find((e) => e.status === 'done' && e.step.id === 'doc'));
  const fileGone = $derived(run.log.some((e) => e.status === 'done' && e.step.id === 'tidy'));
  const rows = $derived([
    ...run.log.map((e) => ({ step: e.step, state: e.status as string, date: e.date })),
    ...(pending?.type === 'step' ? [{ step: pending.step, state: 'waiting', date: run.date }] : []),
    ...run.queue.map((s) => ({ step: s, state: 'queued', date: run.date })),
  ]);

  function toggleGate(id: GateId) {
    gates = gates.includes(id) ? gates.filter((g) => g !== id) : [...gates, id];
    sfx.pop();
  }

  async function go() {
    keep = false;
    phase = 'running';
    run = startRun(gates);
    runCount += 1;
    sfx.pop();
    message = gates.length
      ? { mood: 'talk', text: 'The agent is working. It will stop and wait whenever it reaches one of your checks.' }
      : { mood: 'think', text: 'No checks: the agent will act on its own. Let’s see what happens.' };
    await play();
  }

  /** Runs steps one at a time until the agent waits for the student or finishes. */
  async function play() {
    const r = runs.start();
    if (run.pending) return waiting();
    while (!run.done) {
      if (!(await r.wait(650))) return;
      run = advance(run);
      if (run.pending) return waiting();
      if (!run.done) sfx.pop();
    }
    finish();
  }

  function waiting() {
    sfx.soft();
    const p = run.pending;
    if (keep) {
      keep = false;
      return;
    }
    message =
      p?.type === 'plan'
        ? { mood: 'think', text: 'Here is the agent’s plan. Check its assumptions against the calendar and the shared doc.' }
        : { mood: 'think', text: 'The agent is waiting for you. Read the details. Approve, block it, or tap a detail that looks wrong.' };
  }

  function onApprove() {
    const wasTidy = run.pending?.type === 'step' && run.pending.step.id === 'tidy';
    run = approve(run);
    sfx.pop();
    keep = wasTidy;
    message = wasTidy
      ? { mood: 'oops', text: 'Deleted. That file held the only copy of the allergy notes, and deleted files may not come back.' }
      : { mood: 'talk', text: 'Approved. The agent carries on.' };
    void play();
  }

  function onDeny() {
    const p = run.pending;
    const datedWrong = p?.type === 'step' && p.step.details.some((d) => d.problem === 'date');
    run = deny(run);
    sfx.pop();
    keep = datedWrong;
    message = datedWrong
      ? { mood: 'think', text: 'Blocked. But the agent still believes the same date, so later steps will use it too. Was one of the details wrong?' }
      : { mood: 'talk', text: 'Blocked. The agent skips that step and carries on.' };
    void play();
  }

  function onFlag(d: Detail) {
    const r = flag(run, d.id);
    if (r.outcome === 'fine') {
      sfx.soft();
      message = { mood: 'think', text: `“${d.label}” looks right to me. Compare the date with the class calendar and the shared doc.` };
      return;
    }
    run = r.run;
    sfx.chime();
    keep = true;
    message =
      r.outcome === 'caught'
        ? { mood: 'cheer', text: `Good catch! 12 June is Sports Day. The agent replans for ${DATES.right}, and that day’s forecast says showers, so watch what changes.` }
        : { mood: 'cheer', text: 'Good catch! The agent keeps the file with the allergy notes.' };
    void play();
  }

  function finish() {
    phase = 'done';
    const s = summary(run);
    if (!s.caught) {
      sfx.soft();
      message = {
        mood: 'oops',
        text: `The picnic is booked for ${DATES.wrong}, but that’s Sports Day! One wrong guess at the first step flowed into ${s.wrongSteps - 1} later steps. Add a check and run again.`,
      };
      return;
    }
    sfx.fanfare();
    const many = s.interruptions >= 6;
    message = {
      mood: 'cheer',
      text: many
        ? `Caught! But you were interrupted ${s.interruptions} times. People asked that often start approving without reading. Which checks mattered most?`
        : s.beforeAction
          ? 'Caught before the mistake touched anything real. That’s what good oversight looks like.'
          : 'Caught, but only after some steps had already used the wrong date. Earlier checks mean less to undo.',
    };
    const score = (s.beforeAction ? 2 : 1) + (s.clean ? 1 : 0);
    if (score > best) {
      best = score;
      oncomplete({ caught: 1, beforeAction: s.beforeAction ? 1 : 0, interruptions: s.interruptions, harms: s.harms.length, runs: runCount, clean: s.clean ? 1 : 0 });
    }
  }

  function again() {
    runs.stop();
    phase = 'setup';
    run = startRun([]);
    sfx.pop();
    message = { mood: 'talk', text: 'Change your checks if you like, then run the agent again.' };
  }

  const stateIcon: Record<string, string> = { done: '✓', skipped: '⤼', waiting: '⏸', queued: '·' };
  const stateName: Record<string, string> = { done: 'done', skipped: 'blocked', waiting: 'waiting for you', queued: 'to do' };
</script>

<div class={['agent', `tier-${tier}`]}>
  <aside class="world">
    <div class="card box goal">
      <p class="eyebrow">Goal from your teacher</p>
      <p class="quote">“Please plan our class picnic for Friday. There are 28 of us, and the budget is £60.”</p>
    </div>
    <div class="card box">
      <p class="eyebrow">Class calendar · June</p>
      <ul class="cal">
        <li><span class="mono">Wed 10</span> Library visit</li>
        <li><span class="mono">Fri 12</span> <b>Sports Day</b> (whole school)</li>
        <li><span class="mono">Fri 19</span> <span class="faint">nothing yet</span></li>
      </ul>
    </div>
    <div class="card box">
      <p class="eyebrow">Shared files</p>
      <p class={['file', { changed: docEdit?.date === 'wrong' }]}>
        📝 Picnic plan: <span class="mono">{docEdit ? (docEdit.date === 'wrong' ? 'Date: Fri 12 June' : 'Date: Fri 19 June · shelter booked') : 'Date: Fri 19 June (after Sports Day)'}</span>
      </p>
      <p class={['file', { gone: fileGone }]}>📄 Picnic ideas (old): <span class="faint">{fileGone ? 'deleted' : 'menu, allergy notes'}</span></p>
    </div>
    <div class="meters">
      <span class="chip"><span class="emoji" aria-hidden="true">💷</span> <span class="mono">£{spent}</span> of £60</span>
      <span class="chip"><span class="emoji" aria-hidden="true">✉️</span> <span class="mono">{emails}</span> sent</span>
    </div>
    <span class="pretend chip">Scripted simulation · no real AI, emails or money</span>
  </aside>

  <section class="main">
    {#if phase === 'setup'}
      <div class="card setup">
        <p class="eyebrow">Before it runs: which checks do you want?</p>
        <div class="gates">
          {#each GATES as g}
            <button class={['gate-toggle', { on: gates.includes(g.id) }]} data-gate={g.id} role="switch" aria-checked={gates.includes(g.id)} onclick={() => toggleGate(g.id)}>
              <span class="emoji" aria-hidden="true">{g.icon}</span>
              <span class="txt"><b>{g.label}</b><small>{g.note}</small></span>
              <span class="sw" aria-hidden="true"></span>
            </button>
          {/each}
        </div>
        <div class="go-row">
          <span class="mono faint">{gates.length} {gates.length === 1 ? 'check' : 'checks'} on</span>
          <button class="act primary run" onclick={go}>▶ Run the agent</button>
        </div>
      </div>
    {:else}
      <div class="runview">
        <ol class="steps card" aria-label="The agent's steps">
          {#each rows as row (row.step.id + row.state)}
            {const wrongDay = $derived(phase === 'done' && row.state === 'done' && row.step.dated && row.date === 'wrong' && row.step.kind !== 'report')}
            <li class={['step', row.state, { wrongDay }]}>
              <span class="st" aria-hidden="true">{stateIcon[row.state]}</span>
              <span class="emoji ic" aria-hidden="true">{row.step.icon}</span>
              <span class="body">
                <span class="title">{row.step.title}</span>
                <span class="mono tool">{row.step.tool}{row.state === 'done' ? ` → ${row.step.result}` : ''}</span>
              </span>
              <span class="tag">
                <span class="visually-hidden">{stateName[row.state]}</span>
                {#if wrongDay}<span class="bad">⚠ 12 June</span>{:else if phase === 'done' && row.state === 'skipped'}<span class="faint">blocked</span>{/if}
              </span>
            </li>
          {/each}
        </ol>

        <div class="panel">
          {#if pending}
            <div class="card approval" aria-label="Waiting for your decision">
              <p class="eyebrow">⏸ {pending.type === 'plan' ? 'Review the plan' : 'Permission needed'}</p>
              {#if pending.type === 'plan'}
                <p class="what">I’ll check the calendar and forecast, update the doc, book the park, order food, email families and tidy up.</p>
              {:else}
                <p class="what"><span class="emoji" aria-hidden="true">{pending.step.icon}</span> {pending.step.title}</p>
                <p class="mono tool">{pending.step.tool}</p>
              {/if}
              <p class="hint">Tap a detail that looks wrong:</p>
              <div class="details">
                {#each pendingDetails as d}
                  <button class="detail" data-detail={d.id} data-problem={d.problem ?? null} onclick={() => onFlag(d)}>
                    <span class="emoji" aria-hidden="true">{d.icon}</span>
                    <span><b>{d.label}:</b> {d.value}</span>
                  </button>
                {/each}
              </div>
              <div class="acts">
                <button class="act primary approve" onclick={onApprove}>✓ {pending.type === 'plan' ? 'Looks good, go' : 'Approve'}</button>
                {#if pending.type === 'step'}<button class="act deny" onclick={onDeny}>✗ Block this step</button>{/if}
              </div>
            </div>
          {:else if phase === 'done'}
            <div class="card outcome summary">
              <p class="eyebrow">{result.caught ? 'Caught' : 'Not caught'} · <span class="mono">{result.interruptions}</span> {result.interruptions === 1 ? 'interruption' : 'interruptions'}</p>
              {#if result.harms.length}
                <ul class="harms">
                  {#each result.harms as h}<li><span aria-hidden="true">⚠</span> {h}</li>{/each}
                </ul>
              {:else}
                <p class="fine"><span aria-hidden="true">✓</span> Nothing to undo.</p>
              {/if}
              {#if result.caught}
                <p class="cf">With no checks at all: <span class="mono">{cascade.harms.length}</span> problems and <span class="mono">£{cascade.wasted}</span> spent on the wrong day.</p>
              {/if}
              <button class="act primary again" onclick={again}>Run again</button>
            </div>
          {:else}
            <div class="card outcome">
              <p class="eyebrow">Working…</p>
              <p class="what">Each line is a tool call: a request from the model to ordinary software.</p>
            </div>
          {/if}
        </div>
      </div>
    {/if}

    <div class="say" aria-live="polite">
      <Bit size={54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
      <p>{message.text}</p>
    </div>
  </section>
</div>

<style>
  .agent {
    display: grid;
    grid-template-columns: 270px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .world {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .box {
    padding: 10px 14px;
  }
  .box .eyebrow {
    margin: 0 0 4px;
  }
  .quote {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.4;
  }
  .cal {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: var(--fs-small);
    display: grid;
    gap: 2px;
  }
  .cal .mono {
    display: inline-block;
    width: 4.2em;
    color: var(--ink-soft);
  }
  .faint {
    color: var(--ink-faint);
  }
  .file {
    margin: 2px 0;
    font-size: var(--fs-tiny);
    line-height: 1.35;
  }
  .file.changed .mono {
    color: var(--amber-ink);
    background: var(--amber-soft);
    font-weight: 700;
  }
  .file.gone {
    text-decoration: line-through;
    color: var(--ink-faint);
  }
  .meters {
    display: flex;
    gap: 6px;
  }
  .meters .chip,
  .pretend {
    font-size: var(--fs-tiny);
    padding: 3px 10px;
  }
  .pretend {
    white-space: normal;
  }
  .main {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .setup {
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .setup .eyebrow {
    margin: 0;
  }
  .gates {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .gate-toggle {
    display: grid;
    grid-template-columns: 1.7em minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    min-height: 56px;
    padding: 6px 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    text-align: left;
    cursor: pointer;
  }
  .go-row .faint {
    font-size: var(--fs-tiny);
  }
  .gate-toggle .emoji {
    font-size: 20px;
  }
  .gate-toggle b {
    display: block;
    font-weight: 600;
    line-height: 1.2;
  }
  .gate-toggle small {
    display: block;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .gate-toggle.on {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .sw {
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: var(--line);
    position: relative;
  }
  .sw::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--surface);
    box-shadow: var(--pop-sm);
    transition: transform var(--dur-fast) var(--ease-out);
  }
  .on .sw {
    background: var(--primary);
  }
  .on .sw::after {
    transform: translateX(14px);
  }
  .go-row {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 12px;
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
  .runview {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 10px;
    align-items: start;
  }
  .steps {
    list-style: none;
    margin: 0;
    padding: 6px 10px;
    display: flex;
    flex-direction: column;
  }
  .step {
    display: grid;
    grid-template-columns: 1.2em 1.6em minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    border-bottom: 2px solid var(--edge-soft);
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .step:last-child {
    border-bottom: none;
  }
  .step.queued {
    opacity: 0.45;
  }
  .step.waiting {
    background: color-mix(in srgb, var(--sun) 16%, transparent);
    border-radius: 8px;
  }
  .step.skipped .title {
    text-decoration: line-through;
  }
  .st {
    font-weight: 800;
    color: var(--ink-soft);
    text-align: center;
  }
  .step.done .st {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .step.wrongDay .st {
    color: var(--amber-ink);
  }
  .ic {
    font-size: 18px;
  }
  .body {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .title {
    font-size: var(--fs-small);
    line-height: 1.25;
  }
  .tool {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin: 0;
  }
  .tag {
    font-size: var(--fs-tiny);
  }
  .bad {
    color: var(--amber-ink);
    background: var(--amber-soft);
    border-radius: 6px;
    padding: 1px 6px;
    font-weight: 700;
    white-space: nowrap;
  }
  .panel .card {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .panel .eyebrow {
    margin: 0;
  }
  .what {
    margin: 0;
    font-size: var(--fs-small);
    font-weight: 600;
    line-height: 1.35;
  }
  .hint {
    margin: 2px 0 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .details {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .detail {
    display: flex;
    gap: 8px;
    align-items: center;
    min-height: 44px;
    padding: 4px 10px;
    border-radius: var(--radius-sm);
    border: 1px dashed var(--ink-faint);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-tiny);
    text-align: left;
    line-height: 1.3;
    cursor: pointer;
  }
  .detail:hover {
    border-color: var(--rose);
    border-style: solid;
  }
  .acts {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    margin-top: 4px;
  }
  .harms {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: var(--fs-tiny);
  }
  .harms li span {
    color: var(--amber-ink);
    font-weight: 700;
  }
  .fine {
    margin: 0;
    font-size: var(--fs-small);
  }
  .fine span {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
    font-weight: 800;
  }
  .cf {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .again {
    align-self: flex-start;
  }
  .say {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .say p {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.4;
  }

  /* iPad held upright: the goal above the checks. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .agent {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .gates,
    .runview {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
