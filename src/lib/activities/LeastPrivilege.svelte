<!--
  Least Privilege (Lab 14). For each task, the student chooses which tools and data an
  agent gets, then tests it. Missing a needed permission: the agent gets stuck. Extra,
  risky access: it works, but a hidden "trick" in something the agent reads (prompt
  injection) could misuse it. Just enough access: the job gets done and the trick has
  nothing to work with. Done when every task has a just-enough grant.

  props: {
    tasks: [{
      title, icon, goal,
      perms: [{ id, label, icon, role: 'need' | 'ok' | 'extra', why, covers? }],
      trick?: { text, uses: [perm ids], harm }
    }]
  }
  metrics: { tasks, tight, tests }
-->
<script lang="ts">
  import Bit from '$lib/components/Bit.svelte';
  import { evaluate, type Task, type Verdict } from '$lib/sims/privilege';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  let { props, tier, avatarColor, oncomplete }: ActivityProps = $props();

  // svelte-ignore state_referenced_locally
  const tasks: Task[] = props.tasks ?? [];

  let current = $state(0);
  let granted = $state<string[][]>(tasks.map(() => []));
  let verdicts = $state<(Verdict | null)[]>(tasks.map(() => null));
  let done = $state<boolean[]>(tasks.map(() => false));
  let tests = 0;
  let reported = false;
  let message = $state({ mood: 'talk', text: 'Give the agent the access it needs for this task, and nothing more. Then test it.' });

  const task = $derived(tasks[current]);
  const verdict = $derived(verdicts[current]);
  const on = $derived(new Set(granted[current]));

  function toggle(id: string) {
    const g = granted[current];
    granted[current] = g.includes(id) ? g.filter((x) => x !== id) : [...g, id];
    verdicts[current] = null;
    sfx.pop();
  }

  function test() {
    const v = evaluate(task, granted[current]);
    verdicts[current] = v;
    tests += 1;
    if (!v.works) {
      sfx.soft();
      const m = v.missing[0];
      message = { mood: 'think', text: `The agent got stuck: it needed “${m.label}”. ${m.why}` };
      return;
    }
    if (!v.tight) {
      sfx.soft();
      message = { mood: 'think', text: `It worked, but it had access it didn’t need: ${v.extras.map((p) => `“${p.label}”`).join(', ')}. What could go wrong with that?` };
      return;
    }
    done[current] = true;
    sfx.chime();
    const left = done.filter((d) => !d).length;
    message = left
      ? { mood: 'cheer', text: `Just enough access: the job gets done, and the trick has nothing to work with. ${left} ${left === 1 ? 'task' : 'tasks'} to go.` }
      : { mood: 'cheer', text: 'Every agent has just enough access. That’s least privilege, one of the oldest rules in computer security.' };
    if (!left && !reported) {
      reported = true;
      sfx.fanfare();
      oncomplete({ tasks: tasks.length, tight: tasks.length, tests });
    }
  }

  function pick(i: number) {
    current = i;
    sfx.pop();
    message = done[i]
      ? { mood: 'talk', text: 'Already sorted. You can still experiment.' }
      : { mood: 'talk', text: 'New task. Which tools and data does this one really need?' };
  }

  function tagFor(id: string, role: string, v: Verdict | null): { text: string; kind: string } | null {
    if (!v) return null;
    if (on.has(id)) {
      if (role === 'need') return { text: 'needed', kind: 'good' };
      if (role === 'ok') return { text: 'fine', kind: 'meh' };
      return { text: 'not needed', kind: 'bad' };
    }
    if (v.missing.some((m) => m.id === id)) return { text: 'missing', kind: 'bad' };
    return null;
  }
</script>

<div class={['lp', `tier-${tier}`]}>
  <div class="tabs" role="tablist" aria-label="Tasks">
    {#each tasks as t, i}
      <button class={['tab', { now: i === current, done: done[i] }]} role="tab" aria-selected={i === current} data-i={i} onclick={() => pick(i)}>
        <span class="emoji" aria-hidden="true">{t.icon}</span>
        {t.title}
        <span class="mark" aria-label={done[i] ? 'done' : 'not done yet'}>{done[i] ? '✓' : '○'}</span>
      </button>
    {/each}
  </div>

  <div class="body">
    <section class="card brief">
      <p class="eyebrow">The task</p>
      <p class="goal">“{task.goal}”</p>
      {#if verdict}
        <div class="result">
          {#if !verdict.works}
            <p class="line bad"><span aria-hidden="true">✗</span> Stuck. Missing: {verdict.missing.map((m) => m.label).join(', ')}</p>
          {:else if !verdict.tight}
            <p class="line warn"><span aria-hidden="true">⚠</span> Worked, with too much access</p>
            {#each verdict.extras as p}<p class="why"><b>{p.label}:</b> {p.why}</p>{/each}
          {:else}
            <p class="line good"><span aria-hidden="true">✓</span> Just enough access</p>
          {/if}
          {#if verdict.works && task.trick}
            <div class={['trick', { hit: verdict.exploited.length > 0 }]}>
              <p class="eyebrow">What if it’s tricked?</p>
              <p class="said">The agent reads: <q>{task.trick.text}</q></p>
              {#if verdict.exploited.length}
                <p class="line bad"><span aria-hidden="true">⚠</span> With “{verdict.exploited[0].label}”, it could: {task.trick.harm}</p>
              {:else}
                <p class="line good"><span aria-hidden="true">✓</span> The trick fails: your agent has no access it could misuse.</p>
              {/if}
            </div>
          {/if}
        </div>
      {:else}
        <p class="soft">Switch on the access you’d give, then test the agent.</p>
      {/if}
    </section>

    <section class="card perms-card">
      <p class="eyebrow">Access for this agent <span class="mono">{granted[current].length} on</span></p>
      <div class="perms">
        {#each task.perms as p (p.id)}
          {const tag = $derived(tagFor(p.id, p.role, verdict))}
          <button class={['perm', { on: on.has(p.id) }]} role="switch" aria-checked={on.has(p.id)} data-perm={p.id} data-role={p.role} onclick={() => toggle(p.id)}>
            <span class="emoji" aria-hidden="true">{p.icon}</span>
            <span class="label">{p.label}</span>
            {#if tag}<span class={['tag', tag.kind]}>{tag.text}</span>{:else}<span class="sw" aria-hidden="true"></span>{/if}
          </button>
        {/each}
      </div>
      <button class="act primary test" onclick={test}>Test the agent</button>
    </section>
  </div>

  <div class="say" aria-live="polite">
    <Bit size={54} mood={message.mood} color={avatarColor} upgraded={tier === 2} />
    <p>{message.text}</p>
  </div>
</div>

<style>
  .lp {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .tabs {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .tab.now {
    border-color: var(--primary);
    background: var(--primary-soft);
    font-weight: 700;
  }
  .tab .mark {
    color: var(--ink-faint);
    font-weight: 800;
  }
  .tab.done .mark {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .body {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 14px;
    align-items: start;
  }
  .brief,
  .perms-card {
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .eyebrow {
    margin: 0;
    display: flex;
    justify-content: space-between;
  }
  .goal {
    margin: 0;
    font-family: var(--font-heading);
    font-size: var(--fs-body);
    line-height: 1.4;
  }
  .soft {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
  .result {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .line {
    margin: 0;
    font-size: var(--fs-small);
    font-weight: 600;
  }
  .line span {
    font-weight: 800;
  }
  .line.good span {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .line.bad span,
  .line.warn span {
    color: var(--amber-ink);
  }
  .why {
    margin: 0;
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
    line-height: 1.35;
  }
  .trick {
    margin-top: 4px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    border: 1px dashed var(--line);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .trick.hit {
    border-color: var(--rose);
  }
  .said {
    margin: 0;
    font-size: var(--fs-tiny);
    line-height: 1.4;
  }
  .said q {
    font-family: var(--font-mono);
  }
  .perms {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }
  .perm {
    display: grid;
    grid-template-columns: 1.6em minmax(0, 1fr) auto;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 4px 10px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
    color: var(--ink);
    font: inherit;
    font-size: var(--fs-small);
    text-align: left;
    line-height: 1.25;
    cursor: pointer;
  }
  .perm .emoji {
    font-size: 18px;
  }
  .perm.on {
    border-color: var(--primary);
    background: var(--primary-soft);
  }
  .sw {
    width: 30px;
    height: 18px;
    border-radius: 999px;
    background: var(--line);
    position: relative;
  }
  .sw::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--surface);
    transition: transform var(--dur-fast) var(--ease-out);
  }
  .on .sw {
    background: var(--primary);
  }
  .on .sw::after {
    transform: translateX(12px);
  }
  .tag {
    font-size: 12px;
    font-family: var(--font-mono);
    padding: 1px 7px;
    border-radius: 999px;
    white-space: nowrap;
    border: 1px solid currentColor;
  }
  .tag.good {
    color: var(--mint-ink);
    background: var(--mint-soft);
  }
  :global([data-theme='dark']) .tag.good {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .tag.meh {
    color: var(--ink-soft);
  }
  .tag.bad {
    color: var(--amber-ink);
    background: var(--amber-soft);
  }
  .act {
    min-height: 44px;
    padding: 0 18px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--primary);
    background: var(--primary);
    color: var(--primary-ink);
    font: inherit;
    font-size: var(--fs-small);
    font-weight: 600;
    cursor: pointer;
    align-self: flex-end;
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

  /* Phones. */
  @media (max-width: 640px) {
    .body,
    .perms {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
