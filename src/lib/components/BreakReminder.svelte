<!--
  Counts active time (the window is focused and the child moved or typed in the
  last minute). Reports it for grown-up reports and suggests a stretch after the
  grown-up's chosen number of minutes. It never locks anyone out.
-->
<script lang="ts">
  import { LINES, voice } from '$lib/voice';
  import { api } from '$lib/api';
  import { session } from '$lib/state/session.svelte';
  import Bit from './Bit.svelte';
  import Button from './Button.svelte';
  import Modal from './Modal.svelte';

  let lastInput = Date.now();
  let sinceBreak = $state(0);
  let unsent = 0;
  let show = $state(false);

  $effect(() => {
    const mark = () => (lastInput = Date.now());
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const;
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const tick = setInterval(() => {
      const profile = session.profile;
      if (!profile || !document.hasFocus() || Date.now() - lastInput > 60_000) return;
      sinceBreak += 5;
      unsent += 5;
      if (unsent >= 60) {
        void api.sessionHeartbeat(profile.id, unsent).catch(() => {});
        unsent = 0;
      }
      const minutes = session.settings?.breakMinutes ?? 25;
      if (minutes > 0 && sinceBreak >= minutes * 60 && !show) show = true;
    }, 5000);
    return () => {
      clearInterval(tick);
      events.forEach((e) => window.removeEventListener(e, mark));
    };
  });

  $effect(() => {
    void session.profile?.id; // a new explorer starts fresh
    sinceBreak = 0;
  });

  $effect(() => {
    if (show && (session.profile?.tier ?? 1) === 1) voice(LINES.breakTime);
  });

  function done() {
    show = false;
    sinceBreak = 0;
  }
</script>

<Modal open={show} label="Time for a break" onclose={done}>
  <div class="break">
    {#if session.profile}<Bit size={130} mood="wave" color={session.profile.avatar.color} upgraded={session.profile.tier === 2} />{/if}
    <h2>Time for a quick stretch!</h2>
    <p>You've been learning for a while. Stand up, wiggle, get a drink of water. I'll be right here.</p>
    <Button size="lg" onclick={done}>I took a break</Button>
  </div>
</Modal>

<style>
  .break {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  p {
    color: var(--ink-soft);
    max-width: 32ch;
    margin-bottom: 18px;
  }
</style>
