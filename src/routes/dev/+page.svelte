<!--
  Diagnostics (Phase 0 technical spikes): can this computer's WebView do what later
  activities need? Camera and microphone tests only run when a grown-up presses them,
  and nothing is recorded or saved.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import type { AppInfo } from '$lib/api/types';
  import Button from '$lib/components/Button.svelte';
  import Icon from '$lib/components/Icon.svelte';
  import { playAsMedia } from '$lib/audio-output';
  import { isTauri } from '$lib/state/appearance';
  import { speak, voiceName } from '$lib/narration.svelte';

  type Check = { name: string; ok: boolean | null; detail: string };

  let info = $state<AppInfo | null>(null);
  let checks = $state<Check[]>([]);
  let voices = $state<{ name: string; lang: string; local: boolean }[]>([]);
  let cam = $state<Check>({ name: 'Camera', ok: null, detail: 'Not tested' });
  let mic = $state<Check>({ name: 'Microphone', ok: null, detail: 'Not tested' });
  let video: HTMLVideoElement | undefined = $state();

  onMount(() => {
    void api.getAppInfo().then((i) => (info = i));
    const gl = document.createElement('canvas').getContext('webgl2');
    checks = [
      { name: 'Secure context', ok: window.isSecureContext, detail: `${location.origin}` },
      { name: 'Media devices API', ok: !!navigator.mediaDevices?.getUserMedia, detail: navigator.mediaDevices ? 'navigator.mediaDevices present' : 'missing' },
      { name: 'Speech synthesis', ok: 'speechSynthesis' in window, detail: 'Web Speech API' },
      { name: 'WebGL 2 (for on-device ML)', ok: !!gl, detail: gl ? String(gl.getParameter(gl.VERSION)) : 'unavailable' },
      { name: 'Web Audio', ok: typeof AudioContext !== 'undefined', detail: 'interface sounds' },
      { name: 'User agent', ok: true, detail: navigator.userAgent },
    ];
    const load = () =>
      (voices = speechSynthesis.getVoices().map((v) => ({ name: v.name, lang: v.lang, local: v.localService })));
    load();
    speechSynthesis.addEventListener?.('voiceschanged', load);
  });

  async function testCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (video) {
        video.srcObject = stream;
        await video.play();
      }
      cam = { name: 'Camera', ok: true, detail: `Working: ${stream.getVideoTracks()[0]?.label ?? 'camera'}. Nothing is recorded.` };
      setTimeout(() => stream.getTracks().forEach((t) => t.stop()), 4000);
    } catch (e) {
      cam = { name: 'Camera', ok: false, detail: String(e) };
    }
  }

  async function testMic() {
    if (isTauri()) playAsMedia({ recording: true });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mic = { name: 'Microphone', ok: true, detail: `Working: ${stream.getAudioTracks()[0]?.label ?? 'microphone'}. Nothing is recorded.` };
      stream.getTracks().forEach((t) => t.stop());
    } catch (e) {
      mic = { name: 'Microphone', ok: false, detail: String(e) };
    } finally {
      if (isTauri()) playAsMedia();
    }
  }
</script>

<main class="page">
  <Button variant="ghost" href="/grownups"><Icon name="back" /> Grown-ups</Button>
  <h1>Diagnostics</h1>
  <p class="muted">App {info?.appVersion ?? '…'} · content {info?.contentVersion ?? '…'} · reading voice: {voiceName()}</p>

  <table class="card">
    <tbody>
      {#each [...checks, cam, mic] as c}
        <tr>
          <td class={['state', { ok: c.ok === true, bad: c.ok === false }]}>{c.ok === null ? '–' : c.ok ? '✓' : '✗'}</td>
          <th scope="row">{c.name}</th>
          <td class="detail">{c.detail}</td>
        </tr>
      {/each}
    </tbody>
  </table>

  <div class="row">
    <Button onclick={testCamera}>Test camera</Button>
    <Button onclick={testMic}>Test microphone</Button>
    <Button variant="secondary" onclick={() => speak('Hi! I am Bit. This is how I sound when I read to you.', 'dev')}>Test reading voice</Button>
  </div>
  <!-- svelte-ignore a11y_media_has_caption -->
  <video bind:this={video} class="preview" muted playsinline></video>

  <h2>Voices on this computer ({voices.length})</h2>
  <ul class="voices">
    {#each voices as v}<li><b>{v.name}</b> · {v.lang} · {v.local ? 'offline' : 'online'}</li>{/each}
  </ul>
</main>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 18px 0;
    overflow: hidden;
    font-size: var(--fs-small);
  }
  td,
  th {
    padding: 12px 16px;
    border-bottom: 2px solid var(--edge-soft);
    text-align: left;
    vertical-align: top;
  }
  .state {
    width: 40px;
    font-weight: 700;
    color: var(--ink-faint);
  }
  .ok {
    color: color-mix(in srgb, var(--mint) var(--text-keep), var(--text-mix));
  }
  .bad {
    color: color-mix(in srgb, var(--rose) var(--text-keep), var(--text-mix));
  }
  .detail {
    color: var(--ink-soft);
    word-break: break-all;
  }
  .row {
    display: flex;
    gap: 12px;
  }
  .preview {
    width: 320px;
    margin-top: 14px;
    border-radius: var(--radius);
    background: var(--surface-2);
  }
  .voices {
    font-size: var(--fs-small);
    color: var(--ink-soft);
  }
  .muted {
    color: var(--ink-soft);
  }
</style>
