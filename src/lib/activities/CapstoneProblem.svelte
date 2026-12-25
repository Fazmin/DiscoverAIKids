<!--
  Capstone step 1: pick a problem. Choose a starter project (Bin Buddy, Question Router)
  or your own idea with 2–3 labels, name it, and say who it helps and why AI fits.

  props: {}
  metrics: { chosen, custom }
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { loadProject, project, saveProject, startProject } from '$lib/capstone/project.svelte';
  import { CUSTOM, TEMPLATES, type Label, type Template } from '$lib/capstone/templates';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { avatarColor, oncomplete }: ActivityProps = $props();

  const WHO = ['Students', 'Families', 'Teachers', 'My community', 'People who are new to a place'];
  const WHY = [
    'There are too many to sort by hand',
    'People describe things in many different ways',
    'It needs to help quickly, at any time',
  ];
  const EMOJIS = ['🙂', '🙁', '⭐', '🔥', '🌧️', '🐶', '🐱', '🎵', '📚', '⚽', '🍎', '🚗'];

  let picked = $state<Template['id'] | null>(null);
  let title = $state('');
  let helps = $state('');
  let why = $state('');
  let custom = $state<Label[]>([
    { name: '', emoji: '🙂' },
    { name: '', emoji: '🙁' },
  ]);
  let changing = $state(false);
  let saved = $state(false);
  let say = $state('A good AI project solves a real problem for real people. Pick one to build!');

  onMount(async () => {
    await loadProject();
    if (project.data) {
      saved = true;
      say = `Your project "${project.data.title}" is saved. You can keep it or change it.`;
      oncomplete({ chosen: 1, custom: project.data.template === 'custom' ? 1 : 0 });
    }
  });

  function choose(t: Template) {
    sfx.pop();
    picked = t.id;
    title = t.id === 'custom' ? '' : t.title;
    helps = t.helps || WHO[0];
    why = '';
    say = t.id === 'custom' ? 'Name 2 or 3 labels your AI will choose between.' : `${t.title}: ${t.pitch}`;
  }

  const customLabels = $derived(custom.filter((l) => l.name.trim()));
  const ready = $derived(
    !!picked && title.trim().length > 1 && !!helps && !!why &&
      (picked !== 'custom' || (customLabels.length >= 2 && new Set(customLabels.map((l) => l.name.trim().toLowerCase())).size === customLabels.length)),
  );

  async function save() {
    if (!ready || !picked) return;
    if (picked === 'custom') {
      startProject('custom', { title: title.trim(), labels: customLabels.map((l) => ({ name: l.name.trim().slice(0, 16), emoji: l.emoji })) });
    } else {
      startProject(picked);
    }
    project.data!.title = title.trim().slice(0, 40);
    project.data!.helps = helps;
    project.data!.why = why;
    await saveProject();
    sfx.chime();
    saved = true;
    changing = false;
    say = `"${project.data!.title}" is saved! Next you'll collect the examples it learns from.`;
    oncomplete({ chosen: 1, custom: picked === 'custom' ? 1 : 0 });
  }
</script>

<div class="cap-problem">
  {#if saved && project.data && !changing}
    <div class="summary card">
      <span class="eyebrow">Your project</span>
      <h3>{project.data.title}</h3>
      <p><b>Helps:</b> {project.data.helps}</p>
      <p><b>Why AI:</b> {project.data.why}</p>
      <p class="labels">{#each project.data.labels as l (l.name)}<span class="chip">{l.emoji} {l.name}</span>{/each}</p>
      <Button variant="secondary" size="sm" onclick={() => ((changing = true), (picked = null))}>Change project</Button>
    </div>
  {:else}
    {#if changing}<p class="warn">Choosing again starts a new project and clears its examples.</p>{/if}
    <div class="templates" role="radiogroup" aria-label="Choose a project">
      {#each [...TEMPLATES, CUSTOM] as t (t.id)}
        <button class={['tpl', { on: picked === t.id }]} role="radio" aria-checked={picked === t.id} onclick={() => choose(t)} data-template={t.id}>
          <span class="tpl-emoji emoji">{t.emoji}</span>
          <span class="tpl-title">{t.title}</span>
          <span class="tpl-pitch">{t.pitch}</span>
          {#if t.labels.length}<span class="tpl-labels">{t.labels.map((l) => `${l.emoji} ${l.name}`).join(' · ')}</span>{/if}
        </button>
      {/each}
    </div>

    {#if picked}
      <div class="form card">
        <label class="field">
          <span>Project name</span>
          <input class="title-input" bind:value={title} maxlength="40" placeholder="Give it a name" />
        </label>
        <label class="field">
          <span>Who it helps</span>
          <select class="helps-select" bind:value={helps}>
            {#each WHO as w}<option value={w}>{w}</option>{/each}
            {#if helps && !WHO.includes(helps)}<option value={helps}>{helps}</option>{/if}
          </select>
        </label>
        <fieldset class="field">
          <legend>Why use AI for this?</legend>
          {#each WHY as w, i}
            <label class="radio"><input type="radio" name="why" value={w} bind:group={why} data-why={i} /> {w}</label>
          {/each}
        </fieldset>
        {#if picked === 'custom'}
          <fieldset class="field">
            <legend>Labels (2 or 3)</legend>
            {#each custom as l, i (i)}
              <div class="label-row">
                <select bind:value={l.emoji} aria-label="Emoji for label {i + 1}">{#each EMOJIS as e}<option value={e}>{e}</option>{/each}</select>
                <input class="label-input" bind:value={l.name} maxlength="16" placeholder="Label {i + 1}" />
              </div>
            {/each}
            {#if custom.length < 3}<Button variant="ghost" size="sm" onclick={() => custom.push({ name: '', emoji: '⭐' })}>+ Add a third label</Button>{/if}
          </fieldset>
        {/if}
        <Button onclick={save} disabled={!ready} class="save-project">Save my project</Button>
      </div>
    {/if}
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={saved ? 'cheer' : 'talk'} color={avatarColor} upgraded />
    <p>{say}</p>
  </div>
</div>

<style>
  .cap-problem {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .templates {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
  }
  .tpl {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 14px 16px;
    min-height: 44px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--ink);
    text-align: left;
    cursor: pointer;
  }
  .tpl.on {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent);
  }
  .tpl-emoji {
    font-size: 28px;
  }
  .tpl-title {
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .tpl-pitch,
  .tpl-labels {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .form,
  .summary {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 18px;
    padding: 16px 18px;
  }
  .summary {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  .summary p {
    margin: 0;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    border: 0;
    padding: 0;
    margin: 0;
    font-size: var(--fs-small);
  }
  .field > span,
  legend {
    font-weight: 700;
    color: var(--ink-soft);
    font-size: var(--fs-tiny);
  }
  input,
  select {
    min-height: 40px;
    padding: 6px 10px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
  }
  .radio {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 32px;
  }
  .label-row {
    display: flex;
    gap: 8px;
    margin-bottom: 6px;
  }
  .label-row input {
    flex: 1;
  }
  .labels {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .chip {
    padding: 4px 10px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
  }
  .warn {
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
    font-size: var(--fs-tiny);
  }
  .form :global(.save-project) {
    grid-column: 1 / -1;
    justify-self: start;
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
    .templates,
    .summary {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
