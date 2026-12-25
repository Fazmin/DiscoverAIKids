<!--
  Capstone step 5: write a model card, the honest label every AI model should come with.
  What it's for, what it's not for, the data, how well it works (filled in from the
  student's own results), known limits and how people stay in charge. Then open the poster.

  props: {}
  metrics: { fields }
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { loadProject, project, saveProject } from '$lib/capstone/project.svelte';
  import { sfx } from '$lib/sound';
  import CapstoneStart from './parts/CapstoneStart.svelte';
  import type { ActivityProps } from './types';

  let { avatarColor, oncomplete }: ActivityProps = $props();

  const NOT_FOR = ['Making final decisions without a person checking', 'Anything about people\u2019s health or safety', 'Judging or grading people', 'Situations very different from its examples'];
  const OVERSIGHT = ['A person checks before anything happens', 'Users can always ignore or change its answer', 'It is tested again with new examples every month', 'Anyone can report a mistake, and a person reviews it'];

  let saved = $state(false);
  let say = $state('A model card tells people what your AI is for, how well it works and where it fails. Fill in each part honestly.');

  onMount(loadProject);

  const d = $derived(project.data);
  const fields = $derived(d ? [d.card.use, d.card.notFor, d.card.limits, d.card.oversight].filter((v) => v.trim()).length : 0);
  const suggestion = $derived.by(() => {
    if (!d?.fairness?.before) return '';
    const [a, b] = d.fairness.groups;
    const s = d.fairness.after ?? d.fairness.before;
    const worse = s[a] <= s[b] ? a : b;
    return `It is less accurate for "${worse}" (${Math.round(s[worse] * 100)}%). It only knows words from its examples.`;
  });

  async function save() {
    if (!d || fields < 4) return;
    await saveProject();
    sfx.chime();
    saved = true;
    say = 'Your model card is done. Open your poster to see the whole project, and print it if you like!';
    oncomplete({ fields });
  }
</script>

<div class="cap-card">
  {#if project.loaded && !d}
    <CapstoneStart onstarted={() => (say = 'Bin Buddy is ready. Fill in its model card.')} />
  {:else if d}
    <div class="grid">
      <div class="col card">
        <label class="field">
          <span>Intended use: what is it for, and who for?</span>
          <textarea class="use" bind:value={d.card.use} maxlength="200" rows="2" oninput={() => saveProject(true)}></textarea>
        </label>
        <fieldset class="field">
          <legend>Not for</legend>
          {#each NOT_FOR as n, i}
            <label class="radio"><input type="radio" name="notfor" value={n} bind:group={d.card.notFor} onchange={() => saveProject(true)} data-notfor={i} /> {n}</label>
          {/each}
        </fieldset>
        <fieldset class="field">
          <legend>How people stay in charge</legend>
          {#each OVERSIGHT as o, i}
            <label class="radio"><input type="radio" name="oversight" value={o} bind:group={d.card.oversight} onchange={() => saveProject(true)} data-oversight={i} /> {o}</label>
          {/each}
        </fieldset>
      </div>
      <div class="col card">
        <h4>Data and results <small>(filled in from your project)</small></h4>
        <p class="facts"><span class="mono">{d.examples.length}</span> training examples ({d.labels.map((l) => `${l.emoji} ${d.examples.filter((e) => e.label === l.name).length}`).join(' · ')}), <span class="mono">{d.examples.filter((e) => e.mine).length}</span> written by you</p>
        <p class="facts">Accuracy on unseen examples: <span class="mono">{d.results ? `${Math.round(d.results.accuracy * 100)}%` : 'not trained yet'}</span></p>
        {#if d.fairness?.before}
          {const s = $derived(d.fairness.after ?? d.fairness.before)}
          <p class="facts">Fairness check: {d.fairness.groups.map((g) => `${g} ${Math.round(s[g] * 100)}%`).join(' · ')}</p>
        {/if}
        <label class="field">
          <span>Known limits: where does it fail?</span>
          <textarea class="limits" bind:value={d.card.limits} maxlength="200" rows="3" placeholder={suggestion} oninput={() => saveProject(true)}></textarea>
        </label>
        {#if suggestion && !d.card.limits}
          <Button variant="ghost" size="sm" onclick={() => ((d.card.limits = suggestion), saveProject(true))} class="use-suggestion">Use this suggestion</Button>
        {/if}
        <div class="actions">
          <Button onclick={save} disabled={fields < 4} class="save-card">Save model card</Button>
          {#if saved}<Button variant="sun" href="/project" class="open-poster">Open my poster</Button>{/if}
        </div>
      </div>
    </div>
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={saved ? 'cheer' : 'talk'} color={avatarColor} upgraded />
    <p>{say}</p>
  </div>
</div>

<style>
  .cap-card {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 12px 14px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    border: 0;
    margin: 0;
    padding: 0;
    font-size: var(--fs-tiny);
  }
  .field > span,
  legend {
    font-weight: 700;
    color: var(--ink-soft);
  }
  textarea {
    padding: 6px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
    resize: vertical;
  }
  .radio {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 28px;
  }
  h4 {
    margin: 0;
    font-size: var(--fs-small);
  }
  h4 small {
    font-weight: 400;
    color: var(--ink-soft);
  }
  .facts {
    margin: 0;
    font-size: var(--fs-tiny);
  }
  .actions {
    display: flex;
    gap: 10px;
    margin-top: auto;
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
