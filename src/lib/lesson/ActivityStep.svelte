<script lang="ts">
  import { activities } from '$lib/activities';
  import type { Step } from '$lib/api/types';
  import NarrateButton from '$lib/components/NarrateButton.svelte';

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

  const Activity = $derived(activities[step.component]);
  const spoken = $derived([step.title, step.instructions].filter(Boolean).join('. '));
</script>

<section class="activity tier-{tier}">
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
  {:else}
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
    color: var(--mint);
  }
  .missing {
    color: var(--rose);
  }
</style>
