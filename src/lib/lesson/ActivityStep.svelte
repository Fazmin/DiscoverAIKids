<script lang="ts">
  import type { Component } from 'svelte';
  import { loadActivity } from '$lib/activities';
  import type { ActivityProps } from '$lib/activities/types';
  import type { Step } from '$lib/api/types';
  import NarrateButton from '$lib/components/NarrateButton.svelte';
  import { say } from '$lib/narration.svelte';
  import { session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';
  import { LINES, pick } from '$lib/voice';

  type Props = {
    step: Extract<Step, { type: 'activity' }>;
    tier: number;
    color: string;
    avatarColor: string;
    stepId: string;
    done: boolean;
    oncomplete: (metrics: Record<string, number>) => void;
  };
  let { step, tier, color, avatarColor, stepId, done, oncomplete }: Props = $props();

  let Activity = $state<Component<ActivityProps> | null>(null);
  let missing = $state(false);
  $effect(() => {
    const name = step.component;
    Activity = null;
    const load = loadActivity(name);
    missing = !load;
    void load?.then((c) => {
      if (step.component === name) Activity = c;
    });
  });
  const spoken = $derived([step.title, step.instructions].filter(Boolean).join('. '));

  let host = $state<HTMLElement>();
  const narrate = $derived(tier === 1 && !!session.profile?.settings.narration);

  // Read Bit's replies inside the activity aloud as they appear (Explorers), so a child
  // who can't read yet hears every hint. Activities show these in an aria-live region.
  $effect(() => {
    const el = host;
    // Wait for the activity to be on screen, so its opening words are known.
    if (!el || !narrate || !Activity) return;
    const textOf = (n: Element) => ((n as HTMLElement).innerText ?? n.textContent ?? '').replace(/\s+/g, ' ').trim();
    const seen = new Map<Element, string>();
    for (const r of el.querySelectorAll('[aria-live]')) seen.set(r, textOf(r));
    // Bit's opening words often say how to play: read them once the step's own
    // instructions (started by the lesson player) are done.
    const opening = [...seen.values()].filter((t) => t && !spoken.includes(t));
    const intro = opening.length ? setTimeout(() => say(opening, { id: `${stepId}-bit`, tier, after: true }), 700) : undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver((records) => {
      const regions = new Set<Element>();
      for (const rec of records) {
        const node = rec.target instanceof Element ? rec.target : rec.target.parentElement;
        const region = node?.closest('[aria-live]');
        if (region && el.contains(region)) regions.add(region);
      }
      if (!regions.size) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        for (const r of regions) {
          const text = textOf(r);
          if (!text || text === seen.get(r)) continue;
          seen.set(r, text);
          say(text, { id: `${stepId}-bit`, tier });
        }
      }, 250);
    });
    observer.observe(el, { subtree: true, childList: true, characterData: true });
    return () => {
      clearTimeout(intro);
      clearTimeout(timer);
      observer.disconnect();
    };
  });

  // Finishing an activity gets a happy tune and, for Explorers, a spoken "tap Next".
  // svelte-ignore state_referenced_locally
  let celebrated = done; // coming back to a finished step isn't a new success
  $effect(() => {
    if (!done || celebrated) return;
    celebrated = true;
    sfx.complete();
    // After Bit's own reply (read a moment later), not over it.
    if (narrate) setTimeout(() => say(pick(LINES.activityDone), { id: `${stepId}-done`, tier, after: true }), 700);
  });
</script>

<section class="activity tier-{tier}" bind:this={host}>
  <header>
    <div>
      {#if step.title}<h2>{step.title}</h2>{/if}
      <p class="instructions">{step.instructions}</p>
    </div>
    <div class="side">
      {#if done}<span class="done chip">✓ Done!</span>{/if}
      <NarrateButton text={spoken} id={stepId} label={false} />
    </div>
  </header>
  {#if Activity}
    <Activity props={(step.props ?? {}) as Record<string, any>} {tier} {color} {avatarColor} {oncomplete} />
  {:else if missing}
    <p class="missing">This activity ({step.component}) isn't built yet.</p>
  {/if}
</section>

<style>
  .activity {
    display: flex;
    flex-direction: column;
    gap: 20px;
    max-width: 1080px;
    margin: 0 auto;
  }
  header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20px;
  }
  h2 {
    margin-bottom: 4px;
  }
  .instructions {
    margin: 0;
    color: var(--ink-soft);
    font-size: calc(var(--fs-body) * 1.02);
    max-width: 60ch;
  }
  .side {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .done {
    background: var(--mint-soft);
    color: var(--mint-ink);
    animation: pop-in var(--dur) var(--ease-spring) both;
  }
  :global([data-theme='dark']) .done {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  /* Phones: every activity becomes one column, whatever its columns were, and Bit's
     comments let their buttons drop below the words. */
  @media (max-width: 640px) {
    .activity {
      gap: 14px;
    }
    header {
      gap: 12px;
    }
    .activity > :global(:not(header)) {
      grid-template-columns: minmax(0, 1fr) !important;
      grid-template-rows: none !important;
      grid-template-areas: none !important;
      min-width: 0;
    }
    .activity > :global(:not(header) > *) {
      grid-column: 1 / -1 !important;
      grid-row: auto !important;
      justify-self: stretch !important;
      min-width: 0;
      max-width: 100%;
    }
    .activity :global(.say) {
      flex-wrap: wrap;
      border-radius: var(--radius);
    }
    .activity :global(.say > :is(p, .say-text)) {
      flex: 1 1 60%;
    }
  }
  .missing {
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
  }
</style>
