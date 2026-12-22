<!--
  Dream Helper: design your own helpful AI by picking from choices (no typing):
  who it helps, what examples it learns from, what it does, one safety rule, and a
  name. Then a finished "My AI helper" card appears with Bit. "Make another" starts over.

  props: { steps: [{ key, title, label, say?, options: [{ text, emoji }] }] }
         // label: the line name on the finished card ("Helps", "Learns from"…);
         // a step with key "name" names the helper
  metrics: { made }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import { sfx } from '$lib/sound';
  import MiniRobot from './parts/MiniRobot.svelte';
  import type { ActivityProps } from './types';

  type Option = { text: string; emoji?: string };
  type Step = { key: string; title: string; label: string; say?: string; options: Option[] };

  let { props, tier, color, avatarColor, oncomplete }: ActivityProps = $props();

  // Activities are re-created for every step, so reading props once at the start is intended.
  // svelte-ignore state_referenced_locally
  const steps: Step[] = props.steps ?? [];

  let at = $state(0);
  // Raw (not deeply reactive) so options compare with ===.
  let picks = $state.raw<(Option | null)[]>(steps.map(() => null));
  let made = $state(0);
  let showCard = $state(false);
  let message = $state({ mood: 'wave', text: 'Let’s design an AI helper. You choose everything!' });

  const step = $derived(steps[at]);
  const nameIndex = steps.findIndex((s) => s.key === 'name');
  const helperName = $derived(nameIndex >= 0 ? (picks[nameIndex]?.text ?? 'My helper') : 'My helper');
  const lines = $derived(steps.map((s, i) => ({ s, o: picks[i] })).filter((l, i) => i !== nameIndex && l.o));

  function pick(o: Option) {
    picks = picks.map((p, i) => (i === at ? o : p));
    if (at < steps.length - 1) {
      sfx.pop();
      message = { mood: 'cheer', text: step.say ?? 'Good choice!' };
      at += 1;
      return;
    }
    made += 1;
    showCard = true;
    sfx.fanfare();
    message = { mood: 'cheer', text: `Meet ${helperName}! A helpful tool, designed by you. People stay in charge.` };
    oncomplete({ made });
  }

  function back() {
    if (at === 0) return;
    at -= 1;
    sfx.pop();
    message = { mood: 'talk', text: 'You can change your choice.' };
  }

  function another() {
    picks = steps.map(() => null);
    at = 0;
    showCard = false;
    sfx.pop();
    message = { mood: 'wave', text: 'Let’s make another helper!' };
  }
</script>

<div class="dream tier-{tier}">
  <ol class="bar" aria-label="Steps">
    {#each steps as s, i}
      <li class={['pill', { now: !showCard && i === at, done: !!picks[i] }]}>
        <span class="num">{picks[i] ? '✓' : i + 1}</span>
        {s.label}
      </li>
    {/each}
  </ol>

  {#if !showCard && step}
    <div class="ask">
      {#key at}<h3 class="q">{step.title}</h3>{/key}
      <div class="choices">
        {#each step.options as o (step.key + o.text)}
          <button class={['choice', { sel: picks[at] === o }]} onclick={() => pick(o)}>
            {#if o.emoji}<span class="emoji c-emoji">{o.emoji}</span>{/if}
            <span class="c-text">{o.text}</span>
          </button>
        {/each}
      </div>
      {#if at > 0}<div class="back"><Button variant="ghost" onclick={back}>← Back</Button></div>{/if}
    </div>
  {:else}
    <div class="helper-card card">
      <div class="art">
        <MiniRobot level={6} {color} size={tier === 1 ? 110 : 90} label="Your AI helper, {helperName}" />
        <span class="with-bit"><Bit size={tier === 1 ? 84 : 64} mood="cheer" color={avatarColor} upgraded={tier === 2} /></span>
      </div>
      <div class="about">
        <span class="eyebrow">My AI helper</span>
        <h3>{helperName}</h3>
        <ul>
          {#each lines as l}
            <li><span class="emoji">{l.o?.emoji}</span><span><b>{l.s.label}:</b> {l.o?.text}</span></li>
          {/each}
        </ul>
        <div class="again"><Button variant="secondary" size="sm" class="another" onclick={another}>Make another</Button></div>
      </div>
    </div>
  {/if}

  <div class={['say', { slim: showCard }]} aria-live="polite">
    {#if !showCard}<Bit size={tier === 1 ? 70 : 54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />{/if}
    {#key message.text}<p class="say-text">{message.text}</p>{/key}
  </div>
</div>

<style>
  .dream {
    display: flex;
    flex-direction: column;
    gap: 16px;
    width: 100%;
  }
  .bar {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 14px 4px 4px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    color: var(--ink-soft);
    font-size: var(--fs-small);
    font-weight: 700;
  }
  .pill.now {
    background: color-mix(in srgb, var(--accent) 22%, var(--surface));
    color: var(--ink);
  }
  .num {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: var(--surface);
    font-family: var(--font-heading);
  }
  .pill.done .num {
    background: var(--mint);
    color: var(--mint-ink);
  }
  .ask {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .q {
    margin: 0;
    text-align: center;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }
  .choice {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 158px;
    min-height: 112px;
    padding: 10px 8px;
    border: var(--w-line) solid var(--edge);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow-sm);
    color: var(--ink);
    cursor: pointer;
    transition:
      transform var(--dur-fast) var(--ease-spring),
      border-color var(--dur-fast);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  .choice:hover {
    transform: translateY(-3px);
    border-color: var(--accent);
  }
  .choice.sel {
    border-color: var(--accent);
    box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent) 25%, transparent);
  }
  .c-emoji {
    font-size: 40px;
  }
  .c-text {
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--fs-small);
    line-height: 1.15;
    text-align: center;
  }
  .back {
    display: flex;
    justify-content: center;
  }
  .helper-card {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 24px;
    align-items: center;
    padding: 18px 26px;
    border: 4px solid color-mix(in srgb, var(--accent) 55%, transparent);
    animation: pop-in var(--dur-slow) var(--ease-spring) both;
  }
  .art {
    display: flex;
    align-items: flex-end;
    gap: 4px;
  }
  .about h3 {
    margin: 0 0 6px;
  }
  .about ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .about li {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .about li .emoji {
    font-size: 26px;
  }
  .again {
    margin-top: 10px;
  }
  .say {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 18px 8px 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: var(--pop-sm);
    align-self: center;
    max-width: 820px;
  }
  .say.slim {
    padding: 10px 22px;
  }
  .say-text {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 500;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .tier-2 .say-text {
    font-family: var(--font-body);
    font-weight: 400;
  }
</style>
