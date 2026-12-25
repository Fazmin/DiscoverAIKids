<!--
  Capstone step 4: test for fairness. Check the model on examples written by two groups
  of people. If one group gets worse results, see which examples it missed, add training
  examples in that group's style, and test again. Copying test examples into the training
  data is caught: that would only hide the problem.

  props: { gapLimit?: number (default 0.15) }
  metrics: { gapBefore (points), gapAfter (points), fixed }
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { emojiOf, labelNames, loadProject, project, saveProject } from '$lib/capstone/project.svelte';
  import { evaluate, train, type Report } from '$lib/sims/textclassifier';
  import { sfx } from '$lib/sound';
  import CapstoneStart from './parts/CapstoneStart.svelte';
  import type { ActivityProps } from './types';

  let { props, avatarColor, oncomplete }: ActivityProps = $props();
  // svelte-ignore state_referenced_locally
  const gapLimit: number = props.gapLimit ?? 0.15;

  let report = $state.raw<Report | null>(null);
  let runs = $state(0);
  let added = $state(0);
  let text = $state('');
  let label = $state<string | null>(null);
  let group = $state<string | null>(null);
  let say = $state('Will your AI work as well for everyone? Test it on examples written by two different groups.');
  let done = false;

  onMount(async () => {
    await loadProject();
    const d = project.data;
    if (d && !d.fairness) {
      d.fairness = { groups: ['Short messages', 'Long, detailed messages'], challenge: [], before: null, after: null };
    }
  });

  const d = $derived(project.data);
  const f = $derived(d?.fairness ?? null);
  const custom = $derived(d?.template === 'custom');
  const perGroup = $derived(f ? f.groups.map((g) => f.challenge.filter((e) => e.group === g).length) : [0, 0]);
  const canRun = $derived(!!f && perGroup.every((n) => n >= 2));
  const scores = $derived(report && f ? f.groups.map((g) => report!.byGroup[g]?.accuracy ?? 0) : null);
  const gap = $derived(scores ? Math.abs(scores[0] - scores[1]) : 0);
  const worse = $derived(scores && f ? (scores[0] <= scores[1] ? f.groups[0] : f.groups[1]) : null);

  async function run() {
    if (!d || !f) return;
    const model = train(d.examples, labelNames(d));
    report = evaluate(model, f.challenge);
    runs += 1;
    const s = Object.fromEntries(f.groups.map((g) => [g, report!.byGroup[g]?.accuracy ?? 0]));
    if (runs === 1 || !f.before) f.before = s;
    else f.after = s;
    await saveProject();
    sfx.chime();
    const gapPts = Math.round(Math.abs(s[f.groups[0]] - s[f.groups[1]]) * 100);
    if (gapPts <= gapLimit * 100) {
      say = runs === 1 ? `Only ${gapPts} points apart: the model works about as well for both groups. Still, keep testing with new people.` : `Now only ${gapPts} points apart. You found a gap and fixed it with better data!`;
      finish(runs > 1);
    } else {
      say = `A ${gapPts}-point gap. "${worse}" get worse results. Look at what it missed, then add training examples written their way.`;
      if (runs >= 3) finish(false);
    }
  }

  function finish(fixed: boolean) {
    if (done || !f?.before) return;
    done = true;
    const g = (s: Record<string, number> | null) => (s ? Math.round(Math.abs(s[f.groups[0]] - s[f.groups[1]]) * 100) : 0);
    oncomplete({ gapBefore: g(f.before), gapAfter: g(f.after ?? f.before), fixed: fixed ? 1 : 0 });
  }

  async function addTraining() {
    if (!d || !f || !label || !text.trim()) return;
    const t = text.trim();
    if (f.challenge.some((e) => e.text.toLowerCase() === t.toLowerCase())) {
      say = 'That is one of the test examples! Training on the test would hide the problem, not fix it. Write a new example in the same style.';
      sfx.soft();
      return;
    }
    d.examples.push({ text: t.slice(0, 80), label, mine: true });
    added += 1;
    text = '';
    sfx.pop();
    say = added >= 2 ? 'Good. Now run the check again.' : 'Added. One or two more, then test again.';
    await saveProject(true);
  }

  async function addChallenge() {
    if (!f || !label || !group || !text.trim()) return;
    f.challenge.push({ text: text.trim().slice(0, 80), label, group });
    text = '';
    sfx.pop();
    await saveProject(true);
  }
</script>

<div class="cap-fair">
  {#if project.loaded && !d}
    <CapstoneStart onstarted={() => (say = 'Bin Buddy is ready. Run the fairness check!')} />
  {:else if d && f}
    {#if custom}
      <section class="card panel">
        <h4>Name two groups of people who might write differently, then write test examples for each</h4>
        <div class="row">
          <input class="group-name" bind:value={f.groups[0]} maxlength="30" aria-label="Group A name" />
          <input class="group-name" bind:value={f.groups[1]} maxlength="30" aria-label="Group B name" />
        </div>
        <p class="meta">Test examples: <span class="mono">{perGroup[0]}</span> for {f.groups[0]}, <span class="mono">{perGroup[1]}</span> for {f.groups[1]} (at least 2 each).</p>
        <form class="row" onsubmit={(e) => (e.preventDefault(), addChallenge())}>
          <input class="text-input" bind:value={text} maxlength="80" placeholder="A test example" aria-label="Test example" />
          <select bind:value={group} aria-label="Group">{#each f.groups as g}<option value={g}>{g}</option>{/each}</select>
          <select bind:value={label} aria-label="Correct label">{#each d.labels as l}<option value={l.name}>{l.emoji} {l.name}</option>{/each}</select>
          <Button type="submit" size="sm" disabled={!text.trim() || !group || !label}>Add test</Button>
        </form>
      </section>
    {/if}

    <div class="top">
      <Button onclick={run} disabled={!canRun} class="run-fairness">{runs ? 'Run the check again' : 'Run the fairness check'}</Button>
      <span class="meta">{f.challenge.length} test examples the model has never seen, in two groups</span>
    </div>

    {#if report && scores}
      <div class="grid">
        <section class="card panel">
          <h4>Accuracy by group</h4>
          {#each f.groups as g, i (g)}
            <div class="gbar">
              <span class="gname">{g}</span>
              <span class="track"><span class={{ low: scores[i] < Math.max(...scores) - gapLimit }} style="width: {scores[i] * 100}%"></span></span>
              <span class="mono">{Math.round(scores[i] * 100)}%</span>
            </div>
          {/each}
          {#if f.before && f.after}
            <p class="meta">Before your fix: {f.groups.map((g) => `${Math.round(f.before![g] * 100)}%`).join(' vs ')}</p>
          {/if}
        </section>
        <section class="card panel">
          <h4>What it got wrong{worse ? ` for "${worse}"` : ''}</h4>
          <ul class="wrong">
            {#each report.wrong.filter((w) => w.example.group === worse) as w (w.example.text)}
              <li><span>"{w.example.text}"</span> <span class="meta">is {emojiOf(d, w.example.label)} {w.example.label}, guessed {emojiOf(d, w.predicted)} {w.predicted}</span></li>
            {:else}
              <li class="meta">Nothing! Every example was right.</li>
            {/each}
          </ul>
        </section>
      </div>

      {#if gap > gapLimit}
        <form class="fix card" onsubmit={(e) => (e.preventDefault(), addTraining())}>
          <span class="fix-label">Add training examples written the way "{worse}" write:</span>
          <input class="text-input fix-input" bind:value={text} maxlength="80" placeholder="A new example in their style" aria-label="New training example" />
          <div class="pick">
            {#each d.labels as l (l.name)}
              <button type="button" class={['lab', { on: label === l.name }]} onclick={() => (label = l.name)} data-label={l.name}>{l.emoji} {l.name}</button>
            {/each}
          </div>
          <Button type="submit" size="sm" disabled={!text.trim() || !label} class="add-fix">Add</Button>
        </form>
      {/if}
    {/if}
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={report && gap <= gapLimit ? 'cheer' : 'think'} color={avatarColor} upgraded />
    <p>{say}</p>
  </div>
</div>

<style>
  .cap-fair {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top,
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .panel {
    padding: 12px 14px;
  }
  h4 {
    margin: 0 0 8px;
    font-size: var(--fs-small);
  }
  .meta {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .gbar {
    display: grid;
    grid-template-columns: 1fr 1.4fr 48px;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
    font-size: var(--fs-tiny);
  }
  .track {
    height: 14px;
    border-radius: 7px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .track span {
    display: block;
    height: 100%;
    background: var(--mint);
  }
  .track span.low {
    background: var(--rose);
  }
  .wrong {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 150px;
    overflow-y: auto;
    font-size: var(--fs-tiny);
  }
  .fix {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 10px 12px;
  }
  .fix-label {
    font-size: var(--fs-tiny);
    font-weight: 700;
    width: 100%;
  }
  .text-input,
  .group-name,
  select {
    min-height: 44px;
    padding: 6px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
  }
  .text-input {
    flex: 1;
  }
  .pick {
    display: flex;
    gap: 6px;
  }
  .lab {
    min-height: 44px;
    padding: 0 12px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
    font: inherit;
  }
  .lab.on {
    border-color: var(--accent);
  }
  .say {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .say p {
    margin: 0;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
