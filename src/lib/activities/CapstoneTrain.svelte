<!--
  Capstone step 3: train and test. Train on 75% of the examples and test on the 25% the
  model never saw: accuracy, a confusion table and the words that push toward each label.
  Then try your own sentences and see how sure the model is.

  props: {}
  metrics: { accuracy (0–100), tries }
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { emojiOf, labelNames, loadProject, project, saveProject } from '$lib/capstone/project.svelte';
  import { evaluate, predict, split, topWords, train, type Model, type Report } from '$lib/sims/textclassifier';
  import { sfx } from '$lib/sound';
  import CapstoneStart from './parts/CapstoneStart.svelte';
  import type { ActivityProps } from './types';

  let { avatarColor, oncomplete }: ActivityProps = $props();

  let model = $state.raw<Model | null>(null);
  let report = $state.raw<Report | null>(null);
  let sizes = $state({ train: 0, test: 0 });
  let tryText = $state('');
  let tries = $state(0);
  let say = $state('Press Train. The model learns from most examples and is tested on the rest.');

  onMount(loadProject);

  const d = $derived(project.data);
  const tw = $derived(model ? topWords(model, 4) : {});
  const guess = $derived(model && tryText.trim() ? predict(model, tryText) : null);

  async function doTrain() {
    if (!d) return;
    const labels = labelNames(d);
    const { trainSet, testSet } = split(d.examples, 0.25, d.examples.length);
    model = train(trainSet, labels);
    report = evaluate(model, testSet);
    sizes = { train: trainSet.length, test: testSet.length };
    const perLabel = Object.fromEntries(labels.map((l) => {
      const row = report!.confusion[l];
      const total = Object.values(row).reduce((a, b) => a + b, 0);
      return [l, total ? row[l] / total : 0];
    }));
    d.results = { accuracy: report.accuracy, perLabel, trainCount: trainSet.length, testCount: testSet.length };
    await saveProject();
    sfx.chime();
    const pct = Math.round(report.accuracy * 100);
    say = pct >= 80 ? `${pct}% on examples it never saw. Now try some sentences of your own.` : `${pct}% on unseen examples. More varied examples usually help. Try a few sentences below.`;
  }

  function check() {
    if (!guess || !d) return;
    tries += 1;
    sfx.pop();
    const sure = Math.round(guess.probs[guess.label] * 100);
    say = guess.known === 0 ? 'It knows none of those words, so this is close to a blind guess. Models only know what their data taught them.' : `It says ${emojiOf(d, guess.label)} ${guess.label}, ${sure}% sure.`;
    if (report) oncomplete({ accuracy: Math.round(report.accuracy * 100), tries });
  }
</script>

<div class="cap-train">
  {#if project.loaded && !d}
    <CapstoneStart onstarted={() => (say = 'Bin Buddy is ready. Press Train!')} />
  {:else if d}
    <div class="top">
      <Button onclick={doTrain} class="train-btn">{model ? 'Train again' : 'Train'}</Button>
      <span class="meta">{d.examples.length} examples → train on <span class="mono">{sizes.train || Math.round(d.examples.length * 0.75)}</span>, test on <span class="mono">{sizes.test || Math.round(d.examples.length * 0.25)}</span></span>
      {#if report}<span class="acc mono" data-accuracy={Math.round(report.accuracy * 100)}>{Math.round(report.accuracy * 100)}% accurate</span>{/if}
    </div>

    {#if report && model}
      <div class="grid">
        <section class="card panel">
          <h4>Confusion table <small>(rows: true label · columns: guess)</small></h4>
          <table>
            <thead><tr><th></th>{#each d.labels as l (l.name)}<th>{l.emoji}</th>{/each}</tr></thead>
            <tbody>
              {#each d.labels as a (a.name)}
                <tr>
                  <th>{a.emoji} {a.name}</th>
                  {#each d.labels as p (p.name)}
                    <td class={['mono', { hit: a.name === p.name && report.confusion[a.name][p.name] > 0, miss: a.name !== p.name && report.confusion[a.name][p.name] > 0 }]}>{report.confusion[a.name][p.name]}</td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </section>
        <section class="card panel">
          <h4>Words that point to each label</h4>
          {#each d.labels as l (l.name)}
            <p class="words"><b>{l.emoji} {l.name}:</b> {(tw[l.name] ?? []).join(', ') || '…'}</p>
          {/each}
        </section>
        <section class="card panel try">
          <h4>Try it</h4>
          <form onsubmit={(e) => (e.preventDefault(), check())}>
            <input class="try-input" bind:value={tryText} maxlength="80" placeholder="Type a new example" aria-label="Try a sentence" />
            <Button type="submit" size="sm" disabled={!tryText.trim()} class="try-btn">Ask</Button>
          </form>
          {#if guess}
            {#each d.labels as l (l.name)}
              <div class="prob">
                <span>{l.emoji} {l.name}</span>
                <span class="pbar"><span style="width: {guess.probs[l.name] * 100}%"></span></span>
                <span class="mono">{Math.round(guess.probs[l.name] * 100)}%</span>
              </div>
            {/each}
            <p class="meta">Words it has seen before: <span class="mono">{guess.known}</span></p>
          {/if}
        </section>
      </div>
    {/if}
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={report ? 'cheer' : 'talk'} color={avatarColor} upgraded />
    <p>{say}</p>
  </div>
</div>

<style>
  .cap-train {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .meta {
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
    margin: 0;
  }
  .acc {
    margin-left: auto;
    padding: 6px 14px;
    border-radius: var(--radius-pill);
    background: var(--mint-soft);
    color: var(--mint-ink);
    font-weight: 700;
  }
  :global([data-theme='dark']) .acc {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .grid {
    display: grid;
    grid-template-columns: 1.1fr 1fr 1.1fr;
    gap: 12px;
  }
  .panel {
    padding: 12px 14px;
  }
  h4 {
    margin: 0 0 8px;
    font-size: var(--fs-small);
  }
  h4 small {
    font-weight: 400;
    color: var(--ink-soft);
  }
  table {
    border-collapse: collapse;
    width: 100%;
    font-size: var(--fs-tiny);
  }
  th,
  td {
    padding: 6px;
    text-align: center;
    border: var(--w-thin) solid var(--edge-quiet);
  }
  th:first-child {
    text-align: left;
  }
  td.hit {
    background: var(--mint-soft);
  }
  td.miss {
    background: var(--rose-soft);
  }
  .words {
    margin: 0 0 6px;
    font-size: var(--fs-tiny);
  }
  form {
    display: flex;
    gap: 8px;
    margin-bottom: 8px;
  }
  .try-input {
    flex: 1;
    min-height: 44px;
    padding: 6px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
  }
  .prob {
    display: grid;
    grid-template-columns: 110px 1fr 44px;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-tiny);
  }
  .pbar {
    height: 10px;
    border-radius: 5px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .pbar span {
    display: block;
    height: 100%;
    background: var(--accent);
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
