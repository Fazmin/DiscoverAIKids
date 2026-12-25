<!--
  Grown-ups area: a PIN keeps curious kids out (a speed bump, not real security).
  Inside: each child's progress, tier switching, and device settings.
-->
<script lang="ts">
  import { DEVICE, HERE, WEB } from '$lib/edition';
  import { base } from '$app/paths';
  import licences from '$lib/licences.txt?raw';
  import { onMount } from 'svelte';
  import { api, errorText } from '$lib/api';
  import type { AppInfo, AppSettings, BackupSummary, ChildReport } from '$lib/api/types';
  import Bit from '$lib/components/Bit.svelte';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import Modal from '$lib/components/Modal.svelte';
  import PinPad from '$lib/components/PinPad.svelte';
  import Stars from '$lib/components/Stars.svelte';
  import ThemeToggle from '$lib/components/ThemeToggle.svelte';
  import { applyAppearance, setAccent } from '$lib/state/appearance';
  import { leaveProfile, refreshSettings, session } from '$lib/state/session.svelte';

  type Phase = 'loading' | 'create' | 'confirm' | 'enter' | 'open';
  let phase = $state<Phase>('loading');
  let firstPin = '';
  let pinError = $state('');
  let reports = $state<ChildReport[]>([]);
  let settings = $state<AppSettings | null>(null);
  let info = $state<AppInfo | null>(null);
  let toArchive = $state<ChildReport | null>(null);
  let changingPin = $state(false);
  let toRestore = $state<BackupSummary | null>(null);
  let busy = $state(false);
  let backupError = $state('');

  async function saveBackup() {
    backupError = '';
    busy = true;
    try {
      const name = await api.saveBackup();
      if (name) notice = `Backup saved as “${name}”.`;
    } catch (e) {
      backupError = errorText(e);
    } finally {
      busy = false;
    }
  }

  async function chooseBackup() {
    backupError = '';
    try {
      toRestore = await api.chooseBackup();
    } catch (e) {
      backupError = errorText(e);
    }
  }

  async function restore() {
    busy = true;
    try {
      const restored = await api.restoreBackup();
      toRestore = null;
      // Whoever was signed in may not exist in the restored data.
      leaveProfile();
      document.documentElement.dataset.tier = '2';
      await open();
      notice = `Backup restored: ${restored.children.length === 1 ? '1 child' : `${restored.children.length} children`}.`;
    } catch (e) {
      toRestore = null;
      backupError = errorText(e);
    } finally {
      busy = false;
    }
  }

  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : 'no play yet');
  let notice = $state('');

  onMount(() => {
    // The grown-ups area always uses the calmer Innovator look.
    document.documentElement.dataset.tier = '2';
    setAccent(null);
    void (async () => {
      if (await api.grownupsUnlocked()) await open();
      else phase = (await api.hasPin()) ? 'enter' : 'create';
    })();
    return () => applyAppearance(session.profile);
  });

  async function open() {
    [reports, settings, info] = await Promise.all([api.getReport(), api.getAppSettings(), api.getAppInfo()]);
    phase = 'open';
  }

  async function onPin(pin: string) {
    pinError = '';
    try {
      if (phase === 'create' || changingPin) {
        firstPin = pin;
        phase = 'confirm';
      } else if (phase === 'confirm') {
        if (pin !== firstPin) {
          pinError = "Those PINs didn't match. Try again.";
          phase = changingPin ? 'confirm' : 'create';
          if (!changingPin) firstPin = '';
          return;
        }
        await api.setPin(pin);
        notice = changingPin ? 'PIN changed.' : '';
        changingPin = false;
        await open();
      } else if (await api.verifyPin(pin)) {
        await open();
      } else {
        pinError = "That PIN didn't match.";
      }
    } catch (e) {
      pinError = errorText(e);
    }
  }

  async function saveSettings(patch: Partial<AppSettings>) {
    if (!settings) return;
    settings = await api.setAppSettings({ ...settings, ...patch });
    await refreshSettings();
    notice = 'Settings saved.';
  }

  async function setTier(r: ChildReport, tier: number) {
    await api.setProfileTier(r.profile.id, tier);
    reports = await api.getReport();
    notice = `${r.profile.nickname} is now an ${tier === 1 ? 'Explorer' : 'Innovator'}.`;
  }

  async function archive() {
    if (!toArchive) return;
    await api.archiveProfile(toArchive.profile.id);
    notice = `${toArchive.profile.nickname}'s profile was removed.`;
    toArchive = null;
    reports = await api.getReport();
  }

  async function lock() {
    await api.lockGrownups();
    phase = 'enter';
  }

  const ago = (iso: string | null) => {
    if (!iso) return 'Not yet';
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
  };
  const breakOptions = [0, 15, 20, 25, 30, 45, 60];
</script>

<main class="page grownups">
  <header class="top">
    <Button variant="ghost" href="/"><Icon name="back" /> Back to the explorers</Button>
    <div class="end">
      {#if phase === 'open'}<Button variant="secondary" size="sm" onclick={lock}><Icon name="lock" size={18} /> Lock</Button>{/if}
      <ThemeToggle />
    </div>
  </header>

  {#if phase === 'loading'}
    <p class="muted">Loading…</p>
  {:else if phase !== 'open'}
    <section class="gate card">
      <Bit size={110} mood="idle" upgraded hat={null} antenna={null} />
      <h1>For grown-ups</h1>
      <p class="muted">
        {#if phase === 'create'}Create a 4–6 digit PIN so only grown-ups can change settings.
        {:else if phase === 'confirm'}Type the same PIN again to confirm.
        {:else}Enter your grown-up PIN.{/if}
      </p>
      {#key phase}<PinPad onsubmit={onPin} error={pinError} />{/key}
    </section>
  {:else}
    <h1>Grown-ups</h1>
    {#if notice}<p class="notice" role="status">{notice}</p>{/if}

    <section>
      <h2>Children</h2>
      {#if reports.length === 0}
        <p class="muted">No explorer profiles yet. Children can create one from the start screen.</p>
      {/if}
      <div class="kids">
        {#each reports as r (r.profile.id)}
          <article class="kid card">
            <header>
              <span class="avatar"><Bit size={54} color={r.profile.avatar.color} hat={r.profile.avatar.hat ?? null} antenna={r.profile.avatar.antenna ?? null} upgraded={r.profile.tier === 2} /></span>
              <div>
                <h3>{r.profile.nickname}</h3>
                <span class="muted small">Age {r.profile.ageBand.replace('-', '–')} · {r.rankName} · {r.totalXp} {r.profile.tier === 1 ? 'Sparks' : 'XP'}</span>
              </div>
            </header>
            <dl class="stats">
              <div><dt>Lessons</dt><dd>{r.lessonsCompleted} <small>of {r.lessonsAvailable}</small></dd></div>
              <div><dt>Badges</dt><dd>{r.badgesEarned}</dd></div>
              <div><dt>Last 7 days</dt><dd>{r.minutesLast7Days} <small>min</small></dd></div>
              <div><dt>Last active</dt><dd class="sm">{ago(r.lastActive)}</dd></div>
            </dl>
            <div class="bar" aria-hidden="true"><span style="width: {(r.lessonsCompleted / Math.max(1, r.lessonsAvailable)) * 100}%"></span></div>
            {#if r.quizzes.length}
              <table>
                <thead><tr><th>Quiz</th><th>Best</th><th>Tries</th></tr></thead>
                <tbody>
                  {#each r.quizzes as q}
                    <tr>
                      <td>{r.profile.tier === 1 ? 'World' : 'Lab'} {q.moduleNumber}: {q.moduleTitle}</td>
                      <td>{#if q.attempts}<Stars value={q.bestStars} size={15} />{:else}<span class="muted">–</span>{/if}</td>
                      <td>{q.attempts}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            {/if}
            <footer>
              <div class="seg" role="radiogroup" aria-label="Tier for {r.profile.nickname}">
                <button role="radio" aria-checked={r.profile.tier === 1} class={{ on: r.profile.tier === 1 }} onclick={() => setTier(r, 1)}>Explorer 7–10</button>
                <button role="radio" aria-checked={r.profile.tier === 2} class={{ on: r.profile.tier === 2 }} onclick={() => setTier(r, 2)}>Innovator 11–14</button>
              </div>
              <span class="end">
                <Button variant="secondary" size="sm" href="/grownups/report/{r.profile.id}">Full report</Button>
                <Button variant="ghost" size="sm" onclick={() => (toArchive = r)}>Remove</Button>
              </span>
            </footer>
          </article>
        {/each}
      </div>
    </section>

    {#if settings}
      <section class="card settings">
        <h2>{WEB ? 'Settings' : 'This computer'}</h2>
        <div class="row">
          <div><b>Break reminder</b><p class="muted small">A gentle "time for a stretch" after this many active minutes. It never locks anyone out.</p></div>
          <select aria-label="Break reminder" value={settings.breakMinutes} onchange={(e) => saveSettings({ breakMinutes: Number((e.target as HTMLSelectElement).value) })}>
            {#each breakOptions as m}<option value={m}>{m === 0 ? 'Off' : `${m} minutes`}</option>{/each}
          </select>
        </div>
        <div class="row">
          <div><b>Camera activities</b><p class="muted small">Some later Labs can use the camera to train image models. Pictures never leave this {DEVICE} and are not saved.</p></div>
          <button class={['switch', { on: settings.cameraAllowed }]} role="switch" aria-checked={settings.cameraAllowed} aria-label="Allow camera activities" onclick={() => saveSettings({ cameraAllowed: !settings!.cameraAllowed })}><span></span></button>
        </div>
        <div class="row">
          <div><b>Microphone activities</b><p class="muted small">Used by sound activities in later Labs. Sounds are never recorded or saved.</p></div>
          <button class={['switch', { on: settings.micAllowed }]} role="switch" aria-checked={settings.micAllowed} aria-label="Allow microphone activities" onclick={() => saveSettings({ micAllowed: !settings!.micAllowed })}><span></span></button>
        </div>
        <div class="row">
          <div><b>Open every World and Lab</b><p class="muted small">For previewing or teaching. Children can then start any module in any order.</p></div>
          <button class={['switch', { on: settings.unlockAll }]} role="switch" aria-checked={settings.unlockAll} aria-label="Open every module" onclick={() => saveSettings({ unlockAll: !settings!.unlockAll })}><span></span></button>
        </div>
        <div class="row">
          <div><b>Grown-up PIN</b></div>
          <Button variant="secondary" size="sm" onclick={() => { changingPin = true; pinError = ''; phase = 'create'; }}>Change PIN</Button>
        </div>
      </section>
    {/if}

    <section class="card settings">
      <h2>Backup and restore</h2>
      {#if WEB}
        <p class="keep">
          <b>Progress lives in this browser only.</b> Clearing the browser's data, using a private window or moving to another device starts again
          from the beginning. Save a backup now and then to be safe.
        </p>
      {/if}
      <div class="row">
        <div>
          <b>Save a backup</b>
          <p class="muted small">Every child's progress, stickers, projects and these settings, in one file. {WEB ? 'It also opens in the Windows, Mac and iPad app.' : 'Keep it on a USB stick or another computer.'}</p>
        </div>
        <Button variant="secondary" size="sm" disabled={busy} onclick={saveBackup}>Save a backup…</Button>
      </div>
      <div class="row">
        <div>
          <b>Restore a backup</b>
          <p class="muted small">Replaces everything {HERE} with the backup, including the grown-up PIN. {WEB ? 'Save a backup of what’s here now first, if you want to keep it.' : 'A copy of what’s here now is kept first.'}</p>
        </div>
        <Button variant="secondary" size="sm" disabled={busy} onclick={chooseBackup}>Restore…</Button>
      </div>
      {#if backupError}<p class="error" role="alert">{backupError}</p>{/if}
    </section>

    <section class="card about">
      <h2>Privacy and about</h2>
      {#if WEB}
        <p>Everything your child does stays in this browser: no accounts, no ads, no tracking. Profiles hold only a nickname, an age band and progress. The pages themselves come from GitHub Pages, which, like any web host, can see that a visit was made.</p>
      {:else}
        <p>Everything stays on this computer: no accounts, no internet connection, no tracking. Profiles hold only a nickname, an age band and progress.</p>
      {/if}
      <p class="muted small">App {info?.appVersion} · content {info?.contentVersion} · <a href="{base}/dev">Diagnostics</a></p>
      <details class="credits">
        <summary>Credits and licences</summary>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <pre tabindex="0" aria-label="Credits and licences">{licences}</pre>
      </details>
    </section>
  {/if}
</main>

<Modal open={!!toRestore} label="Restore backup" onclose={() => (toRestore = null)}>
  <h2>Restore this backup?</h2>
  {#if toRestore}
    <p><b>{toRestore.fileName}</b></p>
    <p class="muted">
      {toRestore.children.length ? toRestore.children.join(', ') : 'No children'} · {toRestore.lessonsCompleted} lessons finished · last played {when(toRestore.lastActivity)}
    </p>
  {/if}
  <p>
    Everything {HERE} now will be replaced by the backup.
    {WEB ? 'To keep the current progress, cancel and save a backup of it first.' : "A copy of the current progress is kept in the app's data folder."}
  </p>
  <div class="modal-actions">
    <Button variant="secondary" onclick={() => (toRestore = null)}>Cancel</Button>
    <Button disabled={busy} onclick={restore}>Restore</Button>
  </div>
</Modal>

<Modal open={!!toArchive} label="Remove profile" onclose={() => (toArchive = null)}>
  <h2>Remove {toArchive?.profile.nickname}?</h2>
  <p class="muted">Their progress and badges will no longer be shown.</p>
  <div class="modal-actions">
    <Button variant="secondary" onclick={() => (toArchive = null)}>Keep</Button>
    <Button onclick={archive}>Remove</Button>
  </div>
</Modal>

<style>
  .top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  .end {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .gate {
    max-width: 460px;
    margin: 6vh auto 0;
    padding: 32px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 10px;
  }
  .gate h1 {
    margin: 0;
  }
  .muted {
    color: var(--ink-soft);
  }
  .small {
    font-size: var(--fs-tiny);
  }
  .error {
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
    margin: 8px 0 0;
  }
  .notice {
    padding: 10px 16px;
    border-radius: var(--radius-sm);
    background: var(--mint-soft);
    display: inline-block;
  }
  section {
    margin-bottom: 26px;
  }
  .kids {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(360px, 100%), 1fr));
    gap: 16px;
  }
  .kid {
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .kid header {
    display: flex;
    gap: 12px;
    align-items: center;
  }
  .kid h3 {
    margin: 0;
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 60px;
    height: 60px;
    border-radius: 50%;
    background: var(--surface-2);
    padding-top: 4px;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
    margin: 0;
  }
  dt {
    font-size: var(--fs-tiny);
    color: var(--ink-soft);
  }
  dd {
    margin: 0;
    font-family: var(--font-display);
    font-size: var(--fs-h3);
  }
  dd small,
  dd.sm {
    font-size: var(--fs-small);
  }
  .bar {
    height: 8px;
    border-radius: 9px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--primary);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--fs-tiny);
  }
  th {
    text-align: left;
    color: var(--ink-soft);
    font-weight: 700;
    padding: 4px 0;
  }
  td {
    padding: 5px 0;
    border-top: 2px solid var(--edge-soft);
  }
  .kid footer {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: space-between;
    align-items: center;
    margin-top: auto;
  }
  .seg {
    display: flex;
    gap: 4px;
    padding: 4px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
  }
  .seg button {
    min-height: 38px;
    padding: 0 12px;
    border: none;
    border-radius: 8px;
    background: transparent;
    cursor: pointer;
    font-size: var(--fs-tiny);
    font-weight: 700;
  }
  .seg button.on {
    background: var(--primary);
    color: var(--primary-ink);
  }
  .credits summary {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: var(--ink-soft);
    font-size: var(--fs-small);
    cursor: pointer;
  }
  .credits pre {
    max-height: 320px;
    margin: 4px 0 0;
    padding: 14px 16px;
    border-radius: var(--radius-sm);
    background: var(--surface-2);
    font-family: var(--font-body);
    font-size: var(--fs-tiny);
    white-space: pre-wrap;
    overflow: auto;
  }
  .settings,
  .about {
    padding: 22px 26px;
  }
  .row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
    padding: 14px 0;
    border-top: 2px solid var(--edge-soft);
  }
  .row p {
    margin: 2px 0 0;
    max-width: 70ch;
  }
  select {
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: var(--w-thin) solid var(--edge-quiet);
    background: var(--surface);
  }
  .switch {
    width: 64px;
    height: 36px;
    padding: 3px;
    border: none;
    border-radius: 999px;
    background: var(--line);
    cursor: pointer;
    flex: none;
  }
  .switch span {
    display: block;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: white;
    box-shadow: var(--pop-sm);
    transition: transform var(--dur) var(--ease-spring);
  }
  .switch.on {
    background: var(--mint);
  }
  .switch.on span {
    transform: translateX(28px);
  }
  .modal-actions {
    display: flex;
    gap: 12px;
    justify-content: center;
    margin-top: 16px;
  }
  .keep {
    margin: 0;
    padding: 12px 16px;
    border-radius: var(--radius-sm);
    background: var(--sun-soft);
    color: var(--ink);
    font-size: var(--fs-small);
  }

  /* Phones. */
  @media (max-width: 640px) {
    .top {
      flex-wrap: wrap;
      gap: 8px;
    }
    .top .end {
      margin-left: auto;
    }
  }
</style>
