<!--
  An interactive history of AI: a track of milestones; pick one to read about it.

  props: { events: [{ year, title, text, icon }], completeAt }
  metrics: { opened }
-->
<script lang="ts">
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { sfx } from '$lib/sound';
  import type { ActivityProps } from './types';

  type Event = { year: string; title: string; text: string; icon: string };

  let { props, oncomplete }: ActivityProps = $props();
  // svelte-ignore state_referenced_locally
  const events: Event[] = props.events ?? [];
  // svelte-ignore state_referenced_locally
  const completeAt: number = props.completeAt ?? Math.min(6, events.length);

  let current = $state(0);
  let opened = $state(new Set<number>([0]));
  let reported = 0;

  function open(i: number) {
    current = (i + events.length) % events.length;
    opened = new Set([...opened, current]);
    sfx.pop();
    const n = opened.size;
    if ((n >= completeAt && reported < completeAt) || (n === events.length && reported < n)) {
      reported = n;
      oncomplete({ opened: n });
    }
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') open(current + 1);
    if (e.key === 'ArrowLeft') open(current - 1);
  }

  const ev = $derived(events[current]);
</script>

<div class="timeline">
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <ol class="track" role="listbox" aria-label="AI milestones" tabindex="-1" onkeydown={key}>
    {#each events as e, i}
      <li>
        <button
          class={['node', { now: i === current, seen: opened.has(i) }]}
          role="option"
          aria-selected={i === current}
          onclick={() => open(i)}
        >
          <span class="dot"><span class="emoji">{e.icon}</span></span>
          <span class="year mono">{e.year}</span>
        </button>
      </li>
    {/each}
  </ol>

  {#key current}
    <article class="event card">
      <span class="big emoji">{ev.icon}</span>
      <div>
        <span class="eyebrow">{ev.year}</span>
        <h3>{ev.title}</h3>
        <p>{ev.text}</p>
      </div>
    </article>
  {/key}

  <div class="nav">
    <Button variant="secondary" size="sm" onclick={() => open(current - 1)}><Icon name="back" size={18} /> Earlier</Button>
    <span class="muted">{opened.size} of {events.length} explored</span>
    <Button variant="secondary" size="sm" onclick={() => open(current + 1)}>Later <Icon name="next" size={18} /></Button>
  </div>
</div>

<style>
  .timeline {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .track {
    list-style: none;
    display: flex;
    gap: 0;
    padding: 8px 4px 4px;
    margin: 0;
    overflow-x: auto;
    position: relative;
  }
  .track::before {
    content: '';
    position: absolute;
    left: 24px;
    right: 24px;
    top: 30px;
    height: 4px;
    border-radius: 4px;
    background: var(--line);
  }
  .track li {
    flex: 1 0 70px;
    display: flex;
    justify-content: center;
    position: relative;
  }
  .node {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    border: none;
    background: none;
    color: var(--ink-soft);
    cursor: pointer;
    padding: 0;
  }
  .dot {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--surface);
    border: 2px solid var(--line);
    font-size: 22px;
    transition: transform var(--dur) var(--ease-spring), border-color var(--dur);
  }
  .seen .dot {
    border-color: color-mix(in srgb, var(--accent) 60%, var(--line));
  }
  .now .dot {
    transform: scale(1.18);
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, var(--surface));
  }
  .year {
    font-size: var(--fs-tiny);
  }
  .now .year {
    color: var(--ink);
    font-weight: 700;
  }
  .event {
    display: flex;
    gap: 24px;
    align-items: flex-start;
    padding: 24px 28px;
    animation: fade-up var(--dur) var(--ease-out) both;
  }
  .big {
    font-size: 64px;
  }
  .event h3 {
    margin: 4px 0 8px;
  }
  .event p {
    margin: 0;
    max-width: 64ch;
    line-height: 1.55;
  }
  .nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .muted {
    color: var(--ink-soft);
    font-size: var(--fs-small);
  }
</style>
