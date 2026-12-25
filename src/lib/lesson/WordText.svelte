<!--
  Lesson text whose glossary words can be tapped. The meaning opens right under the text,
  with its picture and a read-aloud button, and the text itself never moves.
-->
<script lang="ts">
  import type { ClassValue } from 'svelte/elements';
  import type { Word } from '$lib/api/types';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import { splitWords } from './words';

  let { text, glossary, class: cls }: { text: string; glossary: Word[]; class?: ClassValue } = $props();
  const uid = $props.id();
  const pieces = $derived(splitWords(text, glossary));
  let open = $state<Word | null>(null);
  // A new step brings new text: nothing stays open from the last one.
  $effect(() => {
    void text;
    open = null;
  });
</script>

<p class={cls}>
  {#each pieces as p}{#if p.word}<button
        type="button"
        class="word"
        aria-expanded={open === p.word}
        aria-controls="meaning-{uid}"
        onclick={() => (open = open === p.word ? null : p.word!)}>{p.text}</button>{:else}{p.text}{/if}{/each}
</p>
<div id="meaning-{uid}" aria-live="polite">
  {#if open}
    {#key open.id}
      <div class="meaning">
        {#if open.emoji}<span class="emoji" aria-hidden="true">{open.emoji}</span>{/if}
        <p><b>{open.term}</b> {open.text}</p>
        <NarrateButton text="{open.term}. {open.text}" id="word-{open.id}" label={false} />
      </div>
    {/key}
  {/if}
</div>

<style>
  .word {
    display: inline;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 700;
    line-height: inherit;
    text-align: inherit;
    text-decoration: underline dotted var(--primary) 2.5px;
    text-underline-offset: 0.24em;
    cursor: pointer;
  }
  .word:hover,
  .word[aria-expanded='true'] {
    background: var(--primary-soft);
    border-radius: 5px;
  }
  .meaning {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: -8px 0 18px;
    padding: 10px 14px;
    border: var(--w-thin) solid var(--edge-quiet);
    border-radius: var(--radius-sm);
    background: var(--primary-soft);
    animation: pop-in var(--dur) var(--ease-out) both;
  }
  .meaning p {
    flex: 1;
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.4;
  }
  .meaning b {
    margin-right: 4px;
  }
  .emoji {
    font-size: 30px;
    line-height: 1.2;
  }
</style>
