<!--
  Capstone step 2: collect and label data. See every example by label, remove poor ones,
  and add your own (short descriptions, never personal information). A balance meter
  warns when one label has far fewer examples than another.

  props: { minPerLabel?: number (default 6), minOwn?: number (default 3) }
  metrics: { examples, added }
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { emojiOf, labelNames, loadProject, project, saveProject } from '$lib/capstone/project.svelte';
  import { sfx } from '$lib/sound';
  import CapstoneStart from './parts/CapstoneStart.svelte';
  import type { ActivityProps } from './types';

  let { props, avatarColor, oncomplete }: ActivityProps = $props();
  // svelte-ignore state_referenced_locally
  const minPerLabel: number = props.minPerLabel ?? 6;
  // svelte-ignore state_referenced_locally
  const minOwn: number = props.minOwn ?? 3;

  let text = $state('');
  let label = $state<string | null>(null);
  let say = $state('Look through the examples. Remove any that are wrong, then add your own.');
  let done = false;

  onMount(loadProject);

  const d = $derived(project.data);
  const counts = $derived(d ? Object.fromEntries(labelNames(d).map((l) => [l, d.examples.filter((e) => e.label === l).length])) : {});
  const own = $derived(d ? d.examples.filter((e) => e.mine).length : 0);
  const maxCount = $derived(Math.max(1, ...Object.values(counts)));
  const minCount = $derived(Math.min(...Object.values(counts), Infinity));
  const balanced = $derived(minCount >= maxCount / 2);
  const enough = $derived(!!d && labelNames(d).every((l) => counts[l] >= minPerLabel) && own >= minOwn);

  // Short, plain descriptions only: nothing that looks like contact details.
  const personal = (t: string) => /@|\d{5,}|https?:|www\./i.test(t);

  $effect(() => {
    if (enough && !done && d) {
      done = true;
      say = balanced ? 'Great data! Every label has enough examples, including some of yours.' : 'Enough examples, but one label has far fewer. Unbalanced data can make the model lean one way.';
      oncomplete({ examples: d.examples.length, added: own });
    }
  });

  async function add() {
    const t = text.trim();
    if (!d || !t || !label) return;
    if (personal(t)) {
      say = 'That looks like contact details. Describe the thing instead, and never add personal information.';
      sfx.soft();
      return;
    }
    if (d.examples.some((e) => e.text.toLowerCase() === t.toLowerCase())) {
      say = 'You already have that one. Try a different way to describe something.';
      sfx.soft();
      return;
    }
    d.examples.push({ text: t.slice(0, 80), label, mine: true });
    d.results = null;
    text = '';
    sfx.chime();
    const left = minOwn - d.examples.filter((e) => e.mine).length;
    say = `Added to ${emojiOf(d, label)} ${label}. ${left > 0 ? `Add ${left} more of your own.` : 'Keep going, or move on when you are happy.'}`;
    await saveProject(true);
  }

  async function remove(i: number) {
    if (!d) return;
    const [gone] = d.examples.splice(i, 1);
    d.results = null;
    sfx.pop();
    say = `Removed "${gone.text}". Good data matters more than lots of data.`;
    await saveProject(true);
  }
</script>

<div class="cap-data">
  {#if project.loaded && !d}
    <CapstoneStart onstarted={() => (say = 'Bin Buddy is ready. Add a few examples of your own!')} />
  {:else if d}
    <div class="cols" style="--n: {d.labels.length}">
      {#each d.labels as l (l.name)}
        <section class="col" data-label={l.name}>
          <header>
            <span class="emoji">{l.emoji}</span> <b>{l.name}</b>
            <span class="count mono">{counts[l.name]}</span>
          </header>
          <div class="bar" aria-hidden="true"><span style="width: {(counts[l.name] / maxCount) * 100}%"></span></div>
          <ul>
            {#each d.examples as e, i (e.text + i)}
              {#if e.label === l.name}
                <li class={{ mine: e.mine }}>
                  <span>{e.text}</span>
                  <button class="x" onclick={() => remove(i)} aria-label="Remove {e.text}">×</button>
                </li>
              {/if}
            {/each}
          </ul>
        </section>
      {/each}
    </div>

    <form class="add card" onsubmit={(e) => (e.preventDefault(), add())}>
      <input class="example-input" bind:value={text} maxlength="80" placeholder="Describe a new example, e.g. empty juice carton" aria-label="New example" />
      <div class="pick" role="radiogroup" aria-label="Label">
        {#each d.labels as l (l.name)}
          <button type="button" class={['lab', { on: label === l.name }]} role="radio" aria-checked={label === l.name} onclick={() => (label = l.name)} data-label={l.name}>{l.emoji} {l.name}</button>
        {/each}
      </div>
      <Button type="submit" size="sm" disabled={!text.trim() || !label} class="add-example">Add</Button>
    </form>
    <p class="meta">
      <span class="mono">{d.examples.length}</span> examples · <span class="mono">{own}</span> written by you
      {#if !balanced}<span class="warn">· unbalanced labels</span>{/if}
      · Never type names or personal details.
    </p>
  {/if}

  <div class="say" aria-live="polite">
    <Bit size={54} mood={enough ? 'cheer' : 'talk'} color={avatarColor} upgraded />
    <p>{say}</p>
  </div>
</div>

<style>
  .cap-data {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .cols {
    display: grid;
    grid-template-columns: repeat(var(--n), 1fr);
    gap: 12px;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 12px;
    border-radius: var(--radius);
    background: var(--surface);
    border: var(--w-thin) solid var(--edge-quiet);
    max-height: 250px;
  }
  .col header {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .count {
    margin-left: auto;
    color: var(--ink-soft);
  }
  .bar {
    height: 6px;
    border-radius: 3px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 2px 4px 2px 10px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font-size: var(--fs-tiny);
  }
  li.mine {
    background: color-mix(in srgb, var(--accent) 18%, var(--surface-2));
    font-weight: 700;
  }
  .x {
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--ink-soft);
    font-size: 18px;
    cursor: pointer;
  }
  .x:hover {
    background: var(--rose-soft);
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
  }
  .add {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
  }
  .example-input {
    flex: 1;
    min-height: 44px;
    padding: 6px 12px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    color: var(--ink);
    font: inherit;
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
    background: color-mix(in srgb, var(--accent) 15%, var(--surface));
  }
  .meta {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  .warn {
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
    font-weight: 700;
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
    .cols {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
