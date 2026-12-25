<!-- The capstone project poster: everything the student built, on one printable page. -->
<script lang="ts">
  import { printPage } from '$lib/print';
  import { onMount } from 'svelte';
  import { loadProject, project } from '$lib/capstone/project.svelte';
  import { templateById } from '$lib/capstone/templates';
  import AppHeader from '$lib/components/AppHeader.svelte';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { setAccent } from '$lib/state/appearance';
  import { requireProfile } from '$lib/state/guard.svelte';
  import { session } from '$lib/state/session.svelte';

  requireProfile();

  onMount(() => {
    setAccent('#5B5BD6');
    void loadProject();
  });

  const d = $derived(project.data);
  const t = $derived(d ? templateById(d.template) : null);
  const max = $derived(d ? Math.max(1, ...d.labels.map((l) => d.examples.filter((e) => e.label === l.name).length)) : 1);
  const today = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  const pct = (v: number) => `${Math.round(v * 100)}%`;
</script>

{#if session.profile}
  <div class="page">
    <div class="no-print"><AppHeader /></div>
    {#if project.loaded && !d}
      <section class="empty card">
        <h1>No project yet</h1>
        <p>Your capstone project starts in the Capstone: Build Your Own AI.</p>
        <Button href="/module/t2-cap"><Icon name="play" size={18} /> Go to the capstone</Button>
      </section>
    {:else if d && t}
      <div class="bar no-print">
        <Button variant="secondary" href="/module/t2-cap"><Icon name="back" size={18} /> Back to the capstone</Button>
        <Button onclick={printPage}><Icon name="print" size={18} /> Print my poster</Button>
      </div>

      <article class="poster" aria-label="Project poster">
        <header class="p-head">
          <span class="p-emoji emoji">{t.emoji}</span>
          <div>
            <p class="kicker">Capstone project · Build Your Own AI</p>
            <h1>{d.title}</h1>
            <p class="pitch">{d.card.use || t.pitch}</p>
          </div>
          <Bit size={84} mood="cheer" color={session.profile.avatar.color} upgraded hat={null} antenna={null} />
        </header>

        <div class="p-grid">
          <section>
            <h2>The problem</h2>
            <p><b>Helps:</b> {d.helps}</p>
            <p><b>Why AI:</b> {d.why}</p>
            <p><b>It chooses between:</b> {d.labels.map((l) => `${l.emoji} ${l.name}`).join(' · ')}</p>
          </section>

          <section>
            <h2>The data</h2>
            {#each d.labels as l (l.name)}
              {const n = $derived(d.examples.filter((e) => e.label === l.name).length)}
              <div class="hbar"><span class="hl">{l.emoji} {l.name}</span><span class="ht"><span style="width: {(n / max) * 100}%"></span></span><span class="mono">{n}</span></div>
            {/each}
            <p class="small"><span class="mono">{d.examples.filter((e) => e.mine).length}</span> examples written by the student.</p>
          </section>

          <section>
            <h2>How well it works</h2>
            {#if d.results}
              <p class="big mono">{pct(d.results.accuracy)}</p>
              <p class="small">correct on {d.results.testCount} examples it never trained on</p>
            {:else}
              <p class="small">Not trained yet.</p>
            {/if}
          </section>

          <section>
            <h2>Fairness check</h2>
            {#if d.fairness?.before}
              {#each d.fairness.groups as g (g)}
                <div class="hbar">
                  <span class="hl">{g}</span>
                  <span class="ht two">
                    <span class="before" style="width: {d.fairness.before[g] * 100}%"></span>
                    {#if d.fairness.after}<span class="after" style="width: {d.fairness.after[g] * 100}%"></span>{/if}
                  </span>
                  <span class="mono">{pct((d.fairness.after ?? d.fairness.before)[g])}</span>
                </div>
              {/each}
              <p class="small">{d.fairness.after ? 'Faint bar: before the fix. Strong bar: after adding more varied examples.' : 'Tested on examples written by two different groups.'}</p>
            {:else}
              <p class="small">Not checked yet.</p>
            {/if}
          </section>

          <section class="card-sec">
            <h2>Model card</h2>
            <dl>
              <dt>Not for</dt><dd>{d.card.notFor || '…'}</dd>
              <dt>Known limits</dt><dd>{d.card.limits || '…'}</dd>
              <dt>People in charge</dt><dd>{d.card.oversight || '…'}</dd>
            </dl>
            <p class="small">{t.caveat}</p>
          </section>
        </div>

        <footer class="p-foot">Made by <b>{session.profile.nickname}</b> · {today} · Discover AI Kids</footer>
      </article>
    {/if}
  </div>
{/if}

<style>
  .bar {
    display: flex;
    justify-content: space-between;
    margin-bottom: 14px;
  }
  .empty {
    padding: 28px;
    text-align: center;
  }
  .poster {
    max-width: 1100px;
    margin: 0 auto 40px;
    padding: 28px 32px;
    border-radius: 16px;
    background: #fdfdff;
    color: #1e2245;
    box-shadow: var(--pop-lg);
    border-top: 10px solid #5b5bd6;
  }
  .p-head {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 18px;
    margin-bottom: 18px;
  }
  .p-emoji {
    display: grid;
    place-items: center;
    width: 84px;
    height: 84px;
    border-radius: 20px;
    background: #ecebff;
    font-size: 48px;
  }
  .kicker {
    margin: 0;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #5b5bd6;
  }
  .poster h1 {
    margin: 2px 0 4px;
    color: #1e2245;
  }
  .pitch {
    margin: 0;
    color: #3a3f63;
  }
  .p-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
  }
  .p-grid section {
    padding: 14px 16px;
    border-radius: 12px;
    background: #f3f3fb;
  }
  .card-sec {
    grid-column: span 2;
  }
  h2 {
    margin: 0 0 8px;
    font-size: 17px;
    color: #1e2245;
  }
  section p {
    margin: 0 0 6px;
    font-size: 14px;
  }
  .small {
    font-size: 12px !important;
    color: #5a5f80;
  }
  .big {
    font-size: 44px !important;
    font-weight: 700;
    color: #1f9d60;
    margin: 0 !important;
  }
  .hbar {
    display: grid;
    grid-template-columns: 1.2fr 1fr 40px;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    margin-bottom: 6px;
  }
  .ht {
    position: relative;
    height: 12px;
    border-radius: 6px;
    background: #e1e1ef;
    overflow: hidden;
  }
  .ht > span {
    position: absolute;
    inset: 0 auto 0 0;
    background: #5b5bd6;
  }
  .ht.two .before {
    background: #b9b8ee;
  }
  .ht.two .after {
    background: #1f9d60;
  }
  dl {
    display: grid;
    grid-template-columns: 150px 1fr;
    gap: 6px 12px;
    margin: 0 0 8px;
    font-size: 14px;
  }
  dt {
    font-weight: 700;
  }
  dd {
    margin: 0;
  }
  .p-foot {
    margin-top: 16px;
    text-align: center;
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
    .poster {
      box-shadow: none;
      margin: 0;
      max-width: none;
    }
  }
  @page {
    size: landscape;
    margin: 10mm;
  }

  /* Phones. */
  @media (max-width: 640px) {
    .bar {
      flex-wrap: wrap;
      gap: 10px;
    }
    .poster {
      padding: 18px 16px;
    }
    .p-head {
      grid-template-columns: auto minmax(0, 1fr);
      gap: 12px;
    }
    .p-head > :global(:last-child) {
      display: none;
    }
    .p-emoji {
      width: 60px;
      height: 60px;
      font-size: 34px;
    }
    .p-grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .card-sec {
      grid-column: auto;
    }
  }
</style>
