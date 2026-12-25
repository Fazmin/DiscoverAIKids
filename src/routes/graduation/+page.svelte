<!-- Explorer Graduation: progress toward it, then Bit's upgrade and a printable certificate. -->
<script lang="ts">
  import { printPage } from '$lib/print';
  import { LINES, lineFor, voice } from '$lib/voice';
  import { api } from '$lib/api';
  import type { Graduation } from '$lib/api/types';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import BadgeIcon from '$lib/components/BadgeIcon.svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Confetti from '$lib/components/Confetti.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import SpeechBubble from '$lib/components/SpeechBubble.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { session } from '$lib/state/session.svelte';
  import { sfx } from '$lib/sound';

  requireProfile();

  let grad = $state<Graduation | null>(null);
  let upgraded = $state(false);
  const profileId = $derived(session.profile?.id);

  $effect(() => {
    const pid = profileId;
    if (!pid) return;
    setAccent('#EAB308');
    api.getGraduation(pid).then((g) => {
      grad = g;
      // Bit upgrades a moment after the page opens, so the child sees it happen.
      if (g.graduatedAt) setTimeout(() => ((upgraded = true), sfx.levelUp(), g.tier === 1 && voice(LINES.graduated)), 900);
      else if (g.tier === 1) voice(g.passed === 0 ? LINES.graduationStart : lineFor.graduationProgress(g.passed, g.total));
    });
  });

  const date = $derived(
    grad?.graduatedAt ? new Date(grad.graduatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '',
  );
  const left = $derived(grad ? grad.total - grad.passed : 0);
  // Innovators: core Labs, chosen electives and the capstone.
  const core = $derived(grad?.worlds.filter((w) => w.kind === 'core') ?? []);
  const electives = $derived(grad?.worlds.filter((w) => w.kind === 'elective') ?? []);
  const capstone = $derived(grad?.worlds.find((w) => w.kind === 'capstone') ?? null);
  const corePassed = $derived(core.filter((w) => w.passed).length);
  const electivesPassed = $derived(electives.filter((w) => w.passed));
  const t2groups = $derived([
    { name: 'Core Labs', list: core },
    { name: 'Electives', list: electives },
    { name: 'Capstone', list: capstone ? [capstone] : [] },
  ]);
  const labCode = (n: number) => (n === 17 ? 'Capstone' : `Lab ${String(n).padStart(2, '0')}`);
</script>

{#if grad && session.profile}
  <div class="page">
    <div class="no-print"><AppHeader /></div>

    {#if grad.tier === 2 && !grad.graduatedAt}
      <section class="road card fade-up">
        <div class="guide">
          <Bit size={130} mood="talk" color={session.profile.avatar.color} upgraded />
          <SpeechBubble>
            Pass the core Labs, at least three electives and the capstone to earn your Innovator Certificate.
            So far: {corePassed} of {core.length} core Labs, {electivesPassed.length} of 3 electives, capstone {capstone?.passed ? 'done' : 'not yet'}.
          </SpeechBubble>
        </div>
        <h1><Icon name="flag" size={30} /> Innovator Certificate</h1>
        {#each t2groups as g (g.name)}
          <h3 class="grp">{g.name}</h3>
          <ul class="worlds labs">
            {#each g.list as w (w.number)}
              <li class={{ passed: w.passed }}>
                <BadgeIcon icon={w.icon} color={w.color} size={60} earned={w.passed} label="{labCode(w.number)}: {w.title}" />
                <span class="w-num">{labCode(w.number)}</span>
              </li>
            {/each}
          </ul>
        {/each}
        <Button href="/home"><Icon name="grid" size={20} /> Back to Labs</Button>
      </section>
    {:else if grad.tier === 2}
      <section class="celebrate no-print fade-up">
        <Confetti />
        <div class="upgrade">
          <Bit size={150} mood="cheer" color={session.profile.avatar.color} upgraded />
          <SpeechBubble>You built your own AI, tested it for fairness and explained it honestly. You're an AI Innovator!</SpeechBubble>
        </div>
        <div class="actions">
          <Button variant="secondary" href="/project"><Icon name="book" size={20} /> My project poster</Button>
          <Button size="lg" onclick={printPage}><Icon name="print" size={20} /> Print my certificate</Button>
        </div>
      </section>

      <article class="certificate innovator" aria-label="Innovator Certificate">
        <div class="frame">
          <p class="org">Discover AI Kids</p>
          <h1 class="cert-title">Innovator Certificate</h1>
          <p class="this">This certificate is proudly given to</p>
          <p class="name">{grad.nickname}</p>
          <p class="for">
            for completing {corePassed === 1 ? 'a core Lab' : `${corePassed} core Labs`} on how AI works and how it affects society{electivesPassed.length
              ? `, the elective${electivesPassed.length === 1 ? '' : 's'} ${electivesPassed.map((w) => w.title).join(', ')},`
              : ','}
            and the capstone project{grad.projectTitle ? ` "${grad.projectTitle}"` : ''}: an AI model they designed, trained, tested for fairness and documented honestly.
          </p>
          <ul class="seals">
            {#each grad.worlds.filter((w) => w.passed) as w (w.number)}
              <li title={w.badgeName}><BadgeIcon icon={w.icon} color={w.color} size={40} label={w.badgeName} /></li>
            {/each}
          </ul>
          <div class="sign">
            <div class="sig-block">
              <span class="sig-date">{date}</span>
              <span class="sig-line">Date</span>
            </div>
            <div class="sig-bit"><Bit size={64} mood="cheer" color={session.profile.avatar.color} upgraded hat={null} antenna={null} /></div>
            <div class="sig-block">
              <span class="sig-name">Bit 2.0</span>
              <span class="sig-line">Your AI guide</span>
            </div>
          </div>
        </div>
      </article>
    {:else if !grad.graduatedAt}
      <section class="road card fade-up">
        <div class="guide">
          <Bit size={150} mood="wave" color={session.profile.avatar.color} />
          <SpeechBubble>
            {grad.passed === 0
              ? 'Pass the quiz in every World to graduate. Let\'s start the adventure!'
              : `You've passed ${grad.passed} of ${grad.total} Worlds. ${left} to go until graduation!`}
          </SpeechBubble>
        </div>
        <h1><Icon name="flag" size={30} /> Explorer Graduation</h1>
        <ul class="worlds">
          {#each grad.worlds as w (w.number)}
            <li class={{ passed: w.passed }}>
              <BadgeIcon icon={w.icon} color={w.color} size={74} earned={w.passed} label="World {w.number}: {w.title}" />
              <span class="w-num">World {w.number}</span>
            </li>
          {/each}
        </ul>
        <Button href="/home"><Icon name="map" size={20} /> Back to the map</Button>
      </section>
    {:else}
      <section class="celebrate no-print fade-up">
        <Confetti />
        <div class="upgrade">
          <Bit size={170} mood="cheer" color={session.profile.avatar.color} {upgraded} />
          <SpeechBubble>
            {upgraded
              ? 'Ta-da! I got an upgrade: Bit 2.0! You explored every World. You are an AI Explorer!'
              : 'You did it! Wait… something is happening to me!'}
          </SpeechBubble>
        </div>
        <div class="actions">
          <Button variant="secondary" href="/home"><Icon name="map" size={20} /> Back to the map</Button>
          <Button size="lg" onclick={printPage}><Icon name="print" size={20} /> Print my certificate</Button>
        </div>
        <p class="note">Ready for more? Ask a grown-up about becoming an <b>Innovator</b> (ages 11 and up). They can switch you in the Grown-ups area.</p>
      </section>

      <article class="certificate" aria-label="Explorer Graduation certificate">
        <div class="frame">
          <p class="org">Discover AI Kids</p>
          <h1 class="cert-title">Explorer Graduation</h1>
          <p class="this">This certificate is proudly given to</p>
          <p class="name">{grad.nickname}</p>
          <p class="for">for exploring all {grad.total} Worlds of artificial intelligence: how AI learns, sees, hears, talks, makes art, makes mistakes, and how people keep it safe and fair.</p>
          <ul class="seals">
            {#each grad.worlds as w (w.number)}
              <li title={w.badgeName}><BadgeIcon icon={w.icon} color={w.color} size={46} label={w.badgeName} /></li>
            {/each}
          </ul>
          <div class="sign">
            <div class="sig-block">
              <span class="sig-date">{date}</span>
              <span class="sig-line">Date</span>
            </div>
            <div class="sig-bit"><Bit size={70} mood="cheer" color={session.profile.avatar.color} upgraded hat={null} antenna={null} /></div>
            <div class="sig-block">
              <span class="sig-name">Bit 2.0</span>
              <span class="sig-line">Your AI guide</span>
            </div>
          </div>
        </div>
      </article>
    {/if}
  </div>
{/if}

<style>
  .road {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 28px;
    text-align: center;
  }
  .road h1 {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    margin: 0;
  }
  .guide,
  .upgrade {
    display: flex;
    align-items: center;
    gap: 18px;
    max-width: 760px;
    text-align: left;
  }
  .worlds {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 14px 22px;
  }
  .worlds li {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }
  .grp {
    margin: 6px 0 0;
    align-self: flex-start;
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .worlds.labs {
    grid-template-columns: repeat(9, 1fr);
    align-self: stretch;
  }
  .certificate.innovator .frame {
    border-color: #5b5bd6;
  }
  .certificate.innovator .name {
    border-bottom-color: #5b5bd6;
  }
  .w-num {
    font-size: var(--fs-tiny);
    font-weight: 700;
    color: var(--ink-faint);
  }
  .passed .w-num {
    color: var(--ink);
  }
  .celebrate {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    margin-bottom: 22px;
  }
  .actions {
    display: flex;
    gap: 12px;
  }
  .note {
    max-width: 60ch;
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--fs-small);
    text-align: center;
  }

  /* The certificate looks like paper in both themes, and is what gets printed. */
  .certificate {
    max-width: 980px;
    margin: 0 auto 40px;
    padding: 18px;
    border-radius: 18px;
    background: #fffdf6;
    color: #1e2245;
    box-shadow: var(--pop-lg);
  }
  .frame {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    padding: 30px 40px 26px;
    border: 4px double #e5a000;
    border-radius: 12px;
    background:
      radial-gradient(circle at 0 0, rgb(234 179 8 / 0.12), transparent 30%),
      radial-gradient(circle at 100% 100%, rgb(91 91 214 / 0.1), transparent 30%);
  }
  .org {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 600;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    font-size: 14px;
    color: #8a6d00;
  }
  .cert-title {
    margin: 6px 0 12px;
    font-size: 44px;
    color: #1e2245;
  }
  .this {
    margin: 0;
    color: #5a5f80;
  }
  .name {
    margin: 4px 0 8px;
    padding: 0 30px 4px;
    border-bottom: 2px solid #e5a000;
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 48px;
    color: #5b5bd6;
  }
  .for {
    max-width: 62ch;
    margin: 0 0 14px;
    color: #3a3f63;
    font-size: 17px;
    line-height: 1.5;
  }
  .seals {
    list-style: none;
    margin: 0 0 16px;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }
  .sign {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: end;
    gap: 30px;
    width: 100%;
    max-width: 700px;
  }
  .sig-block {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .sig-date,
  .sig-name {
    font-family: var(--font-heading);
    font-weight: 600;
    font-size: 20px;
    padding-bottom: 4px;
  }
  .sig-line {
    width: 100%;
    padding-top: 4px;
    border-top: 2px solid #c9c3a8;
    font-size: 13px;
    color: #5a5f80;
  }

  @media print {
    :global(body) {
      background: white !important;
    }
    .no-print {
      display: none !important;
    }
    .certificate {
      box-shadow: none;
      margin: 0;
      max-width: none;
    }
    :global(.toasts) {
      display: none !important;
    }
  }
  @page {
    size: landscape;
    margin: 10mm;
  }

  /* iPad held upright: the Labs fit in rows of six. */
  @media (max-width: 1000px), (orientation: portrait) and (max-width: 1100px) {
    .worlds.labs {
      grid-template-columns: repeat(6, 1fr);
    }
  }

  /* Phones. */
  @media (max-width: 640px) {
    .road h1 :global(svg) {
      display: none;
    }
    .road {
      padding: 18px 14px;
    }
    .guide,
    .upgrade {
      flex-direction: column;
      text-align: center;
    }
    .guide :global(.tail),
    .upgrade :global(.tail) {
      display: none;
    }
    .worlds,
    .worlds.labs {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px 8px;
    }
    .actions {
      flex-wrap: wrap;
      justify-content: center;
    }
    .certificate {
      padding: 8px;
    }
    .frame {
      padding: 20px 14px 18px;
    }
    .cert-title {
      font-size: 32px;
    }
    .name {
      padding-inline: 12px;
      font-size: 34px;
      overflow-wrap: anywhere;
    }
    .sign {
      gap: 10px;
    }
    .sig-date,
    .sig-name {
      font-size: 15px;
    }
  }
</style>
