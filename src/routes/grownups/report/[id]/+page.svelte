<!--
  A child's progress report for grown-ups: what they've done, when they played, what
  each World or Lab taught, and things to talk about or try together. Prints cleanly
  (or saves as PDF from the print dialog).
-->
<script lang="ts">
  import { HERE } from '$lib/edition';
  import { printPage } from '$lib/print';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { api, errorText } from '$lib/api';
  import type { ChildDetail, ModuleReport, ModuleStatus } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Stars from '$lib/components/Stars.svelte';
  import { applyAppearance, setAccent } from '$lib/state/appearance';
  import { session } from '$lib/state/session.svelte';

  let report = $state<ChildDetail | null>(null);
  let error = $state('');

  onMount(() => {
    document.documentElement.dataset.tier = '2';
    setAccent(null);
    api
      .getChildReport(Number(page.params.id))
      .then((r) => (report = r))
      .catch((e) => (error = errorText(e)));
    return () => applyAppearance(session.profile);
  });

  const STATUS: Record<ModuleStatus, string> = {
    soon: 'Coming soon',
    locked: 'Not open yet',
    available: 'Ready to start',
    inProgress: 'In progress',
    completed: 'Lessons done, quiz to go',
    mastered: 'Passed',
  };

  const child = $derived(report?.child);
  const explorer = $derived(child?.profile.tier === 1);
  const unit = $derived(explorer ? 'World' : 'Lab');
  const started = $derived(report?.modules.filter((m) => m.lessonsDone > 0 || m.quizAttempts > 0) ?? []);
  const ahead = $derived(report?.modules.filter((m) => m.lessonsDone === 0 && m.quizAttempts === 0) ?? []);
  const passed = $derived(report?.modules.filter((m) => m.status === 'mastered').length ?? 0);
  const maxMinutes = $derived(Math.max(15, ...(report?.days.map((d) => d.minutes) ?? [0])));
  const weekMinutes = $derived(report?.days.slice(-7).reduce((a, d) => a + d.minutes, 0) ?? 0);
  const today = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

  const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
  const dayLong = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const name = (m: ModuleReport) => (m.number === 17 && !explorer ? 'Capstone' : `${unit} ${m.number}`);
</script>

<main class="page report">
  <nav class="top no-print">
    <Button variant="ghost" href="/grownups"><Icon name="back" /> Grown-ups</Button>
    {#if report}<Button onclick={printPage}><Icon name="print" size={20} /> Print or save as PDF</Button>{/if}
  </nav>

  {#if error}
    <section class="card pad">
      <p>{error}</p>
      <Button href="/grownups">Back to grown-ups</Button>
    </section>
  {:else if report && child}
    <header class="head">
      <span class="avatar"><Bit size={92} color={child.profile.avatar.color} hat={child.profile.avatar.hat ?? null} antenna={child.profile.avatar.antenna ?? null} upgraded={!explorer} lipSync={false} /></span>
      <div>
        <h1>{child.profile.nickname}'s progress</h1>
        <p class="muted">
          {explorer ? 'Explorer (ages 7–10)' : 'Innovator (ages 11–14)'} · age {child.profile.ageBand.replace('-', '–')} · {child.rankName} · report made {today}
        </p>
      </div>
    </header>

    <section class="figs" aria-label="Summary">
      <div><b>{child.lessonsCompleted}<small>&nbsp;of {child.lessonsAvailable}</small></b><span>lessons finished</span></div>
      <div><b>{passed}<small>&nbsp;of {report.modules.length}</small></b><span>{unit}s passed</span></div>
      <div><b>{child.badgesEarned}</b><span>{explorer ? 'stickers' : 'badges'}</span></div>
      <div><b>{report.wordsLearned}<small>&nbsp;of {report.wordsTotal}</small></b><span>{explorer ? 'Word Bank words' : 'glossary terms'}</span></div>
      <div><b>{weekMinutes}<small>&nbsp;min</small></b><span>played in the last 7 days</span></div>
    </section>

    <section class="card pad">
      <h2>The last two weeks</h2>
      <div class="chart" role="img" aria-label="Minutes played each day for the last 14 days: {report.days.map((d) => `${dayLong(d.day)} ${d.minutes}`).join(', ')}">
        {#each report.days as d}
          <div class="col" title="{dayLong(d.day)}: {d.minutes} min">
            <span class="val">{d.minutes || ''}</span>
            <span class="bar" style="height: {(d.minutes / maxMinutes) * 100}%"></span>
            <span class="day">{dayLabel(d.day)}</span>
          </div>
        {/each}
      </div>
      <p class="muted small">Minutes of active play. Short, regular sessions help ideas stick better than long ones.</p>
    </section>

    {#if report.revisit.length || report.projectTitle}
      <div class="two">
        {#if report.revisit.length}
          <section class="card pad">
            <h2>Worth talking through</h2>
            <p class="muted small">Memory Boost questions {child.profile.nickname} has missed more often than not. Ask them to explain their thinking: there's no rush.</p>
            <ul class="revisit">{#each report.revisit as q}<li>{q}</li>{/each}</ul>
          </section>
        {/if}
        {#if report.projectTitle}
          <section class="card pad">
            <h2>Capstone project</h2>
            <p class="project">“{report.projectTitle}”</p>
            <p class="muted small">Ask to see the project poster: it explains the AI they built, how fair it is, and its limits.</p>
          </section>
        {/if}
      </div>
    {/if}

    <section>
      <h2 class="section-title">What {child.profile.nickname} has explored</h2>
      {#if !started.length}
        <p class="muted">Nothing yet. The first {unit} is waiting on the map.</p>
      {/if}
      <div class="mods">
        {#each started as m (m.id)}
          <article class="card mod" style="--c: {m.color}">
            <header>
              <span class="icon emoji" aria-hidden="true">{m.icon}</span>
              <div>
                <h3>{name(m)}: {m.title}</h3>
                <p class="muted small">
                  {STATUS[m.status]} · {m.lessonsDone} of {m.lessonsTotal} lessons
                  {#if m.quizAttempts}· quiz <Stars value={m.quizStars} size={14} />{/if}
                </p>
              </div>
            </header>
            {#if m.summary}<p>{m.summary}</p>{/if}
            {#if m.discuss.length}
              <p class="label">Talk about it</p>
              <ul>{#each m.discuss as q}<li>{q}</li>{/each}</ul>
            {/if}
            {#if m.unplugged}
              <p class="label">Try it away from the screen</p>
              <p>{m.unplugged}</p>
            {/if}
          </article>
        {/each}
      </div>
    </section>

    {#if ahead.length}
      <section class="card pad">
        <h2>Still to come</h2>
        <ul class="ahead">
          {#each ahead as m (m.id)}<li><span class="emoji" aria-hidden="true">{m.icon}</span> {name(m)}: {m.title}</li>{/each}
        </ul>
      </section>
    {/if}

    <p class="muted small foot">Everything in this report stays {HERE}. Discover AI Kids has no accounts and sends nothing anywhere.</p>
  {/if}
</main>

<style>
  .report {
    max-width: 1000px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 20px;
  }
  h1 {
    margin: 0 0 4px;
  }
  h2 {
    margin: 0 0 12px;
  }
  .section-title {
    margin-bottom: 14px;
  }
  .muted {
    color: var(--ink-soft);
    margin: 0;
  }
  .small {
    font-size: var(--fs-tiny);
  }
  .pad {
    padding: 22px 24px;
  }
  .figs {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
  }
  .figs div {
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
  }
  .figs b {
    font-family: var(--font-heading);
    font-size: 1.9rem;
    line-height: 1.1;
  }
  .figs small {
    font-size: 0.95rem;
    color: var(--ink-soft);
    font-weight: 500;
  }
  .figs span {
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .chart {
    display: grid;
    grid-template-columns: repeat(14, minmax(0, 1fr));
    gap: 8px;
    height: 170px;
    align-items: end;
    margin-bottom: 10px;
  }
  .col {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    gap: 4px;
  }
  .bar {
    width: 100%;
    min-height: 3px;
    border-radius: 6px 6px 2px 2px;
    background: var(--primary);
  }
  .val {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .day {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .two {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 16px;
  }
  .revisit li,
  .ahead li {
    margin: 6px 0;
  }
  .project {
    font-family: var(--font-heading);
    font-size: 1.3rem;
    margin: 0 0 8px;
  }
  .mods {
    display: grid;
    gap: 14px;
  }
  .mod {
    padding: 20px 24px;
    border-left: 6px solid var(--c);
    break-inside: avoid;
  }
  .mod header {
    display: flex;
    gap: 14px;
    align-items: center;
    margin-bottom: 8px;
  }
  .mod h3 {
    margin: 0;
  }
  .mod .icon {
    font-size: 2rem;
  }
  .mod p {
    margin: 6px 0;
  }
  .label {
    font-family: var(--font-heading);
    font-weight: 600;
    margin-top: 12px !important;
  }
  .mod ul {
    margin: 4px 0;
    padding-left: 1.3em;
  }
  .ahead {
    list-style: none;
    padding: 0;
    margin: 0;
    columns: 2;
  }
  .foot {
    text-align: center;
  }

  @media print {
    :global(html),
    :global(body) {
      background: #fff !important;
      color: #000 !important;
    }
    .report {
      max-width: none;
      gap: 14px;
    }
    .no-print {
      display: none !important;
    }
    .card,
    .figs div {
      box-shadow: none !important;
      border: 1px solid #ccc;
      background: #fff !important;
      color: #000;
    }
    .bar {
      background: #444;
      print-color-adjust: exact;
    }
    .muted,
    .val,
    .day,
    .figs span,
    .figs small {
      color: #333;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .top {
      flex-wrap: wrap;
      gap: 8px;
    }
  }
</style>
