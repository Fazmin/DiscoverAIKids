<!-- The Word Bank (Explorers) or glossary (Innovators): every new word, collected by finishing lessons. -->
<script lang="ts">
  import { LINES, lineFor, voice } from '$lib/voice';
  import { api } from '$lib/api';
  import type { WordBank } from '$lib/api/types';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import Bit from '$lib/components/Bit.svelte';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { session } from '$lib/state/session.svelte';

  requireProfile();

  let bank = $state<WordBank | null>(null);
  const profileId = $derived(session.profile?.id);
  const tier = $derived(session.profile?.tier ?? 1);

  $effect(() => {
    const pid = profileId;
    if (!pid) return;
    setAccent(null);
    api.getWordBank(pid).then((b) => {
      bank = b;
      if (session.profile?.tier === 1) voice(LINES.wordBank);
    });
  });

  const label = (n: number) => (tier === 1 ? `World ${n}` : `Lab ${String(n).padStart(2, '0')}`);
</script>

{#if bank && session.profile}
  <div class="page">
    <AppHeader />
    <header class="head fade-up">
      <div>
        <h1>{tier === 1 ? 'My Word Bank' : 'Glossary'}</h1>
        <p class="count"><b>{bank.collected}</b> of {bank.total} {tier === 1 ? 'words collected' : 'terms collected'}</p>
        <div class="meter" aria-hidden="true"><span style="width: {(bank.collected / Math.max(1, bank.total)) * 100}%"></span></div>
      </div>
      {#if tier === 1}
        <div class="tip">
          <Bit size={84} mood="talk" color={session.profile.avatar.color} />
          <p>Every lesson teaches new words. Finish a lesson to put its words in your bank!</p>
        </div>
      {/if}
    </header>

    {#if bank.collected === 0}
      <p class="empty">No words yet. Finish your first lesson to collect some!</p>
    {/if}

    {#each bank.groups as g (g.moduleId)}
      <section class="group" style="--c: {g.moduleColor}">
        <h2><span class="g-icon emoji">{g.moduleIcon}</span> <span class="g-label">{label(g.moduleNumber)}</span> {g.moduleTitle}</h2>
        <ul class={['words', `tier-${tier}`]}>
          {#each g.words as w (w.id)}
            <li class="word">
              {#if w.emoji}<span class="w-emoji emoji" aria-hidden="true">{w.emoji}</span>{/if}
              <div class="w-body">
                <span class="term">{w.term}</span>
                <span class="def">{w.text}</span>
              </div>
              <span class="say"><NarrateButton text="{w.term}. {w.text}" id="word-{w.id}" label={false} /></span>
            </li>
          {/each}
          {#each Array.from({ length: g.missing }) as _, i (i)}
            <li class="word missing" aria-label="A word you haven't collected yet">
              <span class="w-emoji">?</span>
              <div class="w-body"><span class="term">???</span><span class="def">Finish more lessons in this {tier === 1 ? 'World' : 'Lab'} to collect it.</span></div>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
{/if}

<style>
  .head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    margin: 10px 0 24px;
  }
  .head h1 {
    margin-bottom: 4px;
  }
  .count {
    color: var(--ink-soft);
    margin: 0 0 10px;
  }
  .meter {
    width: 420px;
    max-width: 100%;
    height: 14px;
    border-radius: 9px;
    background: var(--surface);
    box-shadow: inset 0 0 0 var(--w-thin) var(--edge-quiet);
    overflow: hidden;
  }
  .meter span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, var(--sky), var(--primary));
  }
  .tip {
    display: flex;
    align-items: center;
    gap: 12px;
    max-width: 440px;
    padding: 8px 18px 8px 8px;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--pop-sm);
  }
  .tip p {
    margin: 0;
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .empty {
    color: var(--ink-soft);
  }
  .group {
    margin-bottom: 28px;
  }
  .group h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: var(--fs-h3);
  }
  .g-icon {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--c) 22%, var(--surface));
    font-size: 24px;
  }
  .g-label {
    color: color-mix(in srgb, var(--c) var(--text-keep), var(--text-mix));
  }
  .words {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 14px;
  }
  .words.tier-2 {
    grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
    gap: 10px;
  }
  .word {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--pop-sm);
    border-left: 8px solid var(--c);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .tier-2 .word {
    border-radius: var(--radius);
    border-left-width: 4px;
    padding: 10px 14px;
  }
  .word.missing {
    background: color-mix(in srgb, var(--surface) 55%, transparent);
    border: 2px dashed var(--ink-faint);
    box-shadow: none;
    animation: none;
  }
  .w-emoji {
    flex: none;
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--c) 14%, var(--surface-2));
    font-size: 36px;
  }
  .missing .w-emoji {
    background: var(--surface-2);
    color: var(--ink-faint);
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .tier-2 .w-emoji {
    width: 44px;
    height: 44px;
    font-size: 24px;
  }
  .w-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-width: 0;
  }
  .term {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: calc(var(--fs-body) * 1.05);
  }
  .missing .term {
    color: var(--ink-faint);
  }
  .def {
    color: var(--ink-soft);
    font-size: var(--fs-small);
    line-height: 1.35;
  }
  .say {
    flex: none;
  }

  /* iPad held upright: the progress meter and tip go under the title. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .head {
      flex-wrap: wrap;
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .head {
      gap: 14px;
      margin: 4px 0 18px;
    }
    .head > div:first-child {
      flex: 1 0 100%;
      min-width: 0;
    }
    .words,
    .words.tier-2 {
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
    }
    .word {
      gap: 12px;
      padding: 12px;
    }
    .w-emoji {
      width: 52px;
      height: 52px;
      font-size: 30px;
    }
  }
</style>
