<!-- Points toasts, plus one badge or rank-up moment at a time. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { celebration, dismissMoment } from '$lib/state/celebrate.svelte';
  import { session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';
  import { LINES, voice } from '$lib/voice';
  import BadgeIcon from './BadgeIcon.svelte';
  import Bit from './Bit.svelte';
  import Button from './Button.svelte';
  import Confetti from './Confetti.svelte';
  import Icon from './Icon.svelte';
  import Modal from './Modal.svelte';

  const moment = $derived(celebration.queue[0] ?? null);
  const tier = $derived(session.profile?.tier ?? 1);

  // Each kind of moment has its own sound, and Explorers hear what happened.
  $effect(() => {
    if (!moment) return;
    if (moment.kind === 'badge') {
      sfx.sticker();
      if (tier === 1) voice(LINES.sticker, { after: true });
    } else if (moment.kind === 'rank') {
      sfx.levelUp();
      if (tier === 1) voice(LINES.rankUp, { after: true });
    } else {
      sfx.unlock();
      if (tier === 1) voice(LINES.unlock, { after: true });
    }
  });

  // Show the first new hat or antenna on Bit, so the child sees it straight away.
  const preview = $derived.by(() => {
    if (moment?.kind !== 'unlock') return null;
    const hat = moment.items.find((i) => i.slot === 'hat')?.id ?? null;
    const antenna = moment.items.find((i) => i.slot === 'antenna')?.id ?? null;
    const color = moment.items.find((i) => i.slot === 'color')?.value ?? session.profile?.avatar.color;
    return { hat, antenna, color };
  });

  function tryOn() {
    dismissMoment();
    void goto('/bit');
  }
</script>

<div class="toasts" aria-live="polite">
  {#each celebration.toasts as t (t.id)}
    <div class="toast"><Icon name="sparkle" size={20} /> {t.text}</div>
  {/each}
</div>

<Modal open={!!moment} label="You earned something!" onclose={dismissMoment}>
  {#if moment?.kind === 'badge'}
    <div class="moment">
      <Confetti />
      <p class="eyebrow">{tier === 1 ? 'New sticker!' : 'Badge unlocked'}</p>
      <div class="pop"><BadgeIcon icon={moment.badge.icon} color={moment.badge.color} size={150} label={moment.badge.name} /></div>
      <h2>{moment.badge.name}</h2>
      <p class="desc">{moment.badge.description}</p>
      <Button size="lg" onclick={dismissMoment}>{tier === 1 ? 'Yay!' : 'Nice'}</Button>
    </div>
  {:else if moment?.kind === 'rank'}
    <div class="moment">
      <Confetti />
      <p class="eyebrow">{tier === 1 ? 'You levelled up!' : 'New rank'}</p>
      <div class="pop rank-art">
        {#if session.profile}<Bit size={120} mood="cheer" color={session.profile.avatar.color} upgraded={tier === 2} />{/if}
        <span class="rank-icon emoji">{moment.rank.icon}</span>
      </div>
      <h2>You're now a {moment.rank.name}!</h2>
      <Button size="lg" onclick={dismissMoment}>{tier === 1 ? 'Awesome!' : 'Continue'}</Button>
    </div>
  {:else if moment?.kind === 'unlock' && preview}
    <div class="moment">
      <Confetti />
      <p class="eyebrow">{tier === 1 ? 'New things for Bit!' : 'Unlocked for Bit'}</p>
      <div class="pop">
        <Bit size={130} mood="cheer" color={preview.color} upgraded={tier === 2} hat={preview.hat ?? session.profile?.avatar.hat ?? null} antenna={preview.antenna ?? session.profile?.avatar.antenna ?? null} />
      </div>
      <ul class="unlocks">
        {#each moment.items as item (item.id)}
          <li><span class="emoji">{item.icon}</span> {item.name}</li>
        {/each}
      </ul>
      <div class="two">
        <Button variant="secondary" onclick={dismissMoment}>Later</Button>
        <Button size="lg" onclick={tryOn}>Try it on!</Button>
      </div>
    </div>
  {/if}
</Modal>

<style>
  .unlocks {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    margin: 4px 0 14px;
    padding: 0;
    list-style: none;
  }
  .unlocks li {
    padding: 6px 14px;
    border-radius: var(--radius-pill);
    background: var(--surface-2);
    font-family: var(--font-heading);
    font-weight: 600;
  }
  .two {
    display: flex;
    gap: 12px;
    justify-content: center;
  }
  .toasts {
    position: fixed;
    top: 18px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    z-index: 50;
    pointer-events: none;
  }
  .toast {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 20px;
    border-radius: 999px;
    background: var(--sun);
    color: #3a2a00;
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: var(--fs-body);
    box-shadow: 0 6px 0 var(--sun-deep), var(--shadow);
    animation: toast-in 2.2s var(--ease-out) both;
  }
  @keyframes toast-in {
    0% { opacity: 0; transform: translateY(-20px) scale(0.8); }
    12% { opacity: 1; transform: translateY(0) scale(1.06); }
    20% { transform: scale(1); }
    80% { opacity: 1; transform: translateY(0); }
    100% { opacity: 0; transform: translateY(-12px); }
  }
  .moment {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .pop {
    margin: 8px 0 14px;
    animation: badge-pop 0.8s var(--ease-spring) both;
  }
  .rank-art {
    position: relative;
  }
  .rank-icon {
    position: absolute;
    right: -18px;
    top: -8px;
    font-size: 48px;
  }
  .desc {
    color: var(--ink-soft);
    max-width: 34ch;
    margin-bottom: 20px;
  }
  @keyframes badge-pop {
    from { transform: scale(0.2) rotate(-25deg); opacity: 0; }
    to { transform: none; opacity: 1; }
  }
</style>
