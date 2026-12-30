// "Read to me". Explorer lines play recorded narration (rendered ahead of time by
// scripts/build-narration.mjs, see docs/NARRATION.md) in the voice the child picked:
// British (Alice) or American (Jessica). Anything without a recording, and all Innovator
// text, uses the computer's own offline voices (Web Speech API), in the matching accent.

import { base } from '$app/paths';
import type { BitVoice } from './api/types';
import { wake } from './audio-output';
import manifest from './narration-manifest.json';
import manifestUs from './narration-manifest-us.json';
import { cleanSpeech, speechKey } from './narration-key.js';

/** Recorded lines, and the folder their clips are in, for each voice. */
const clips: Record<BitVoice, { keys: Set<string>; dir: string; name: string | null }> = {
  british: { keys: new Set<string>(manifest.keys), dir: `${base}/narration`, name: manifest.voice },
  american: { keys: new Set<string>(manifestUs.keys), dir: `${base}/narration-us`, name: manifestUs.voice },
};
const recorded = new Set<string>([...clips.british.keys, ...clips.american.keys]);
let chosen: BitVoice = 'british';

/**
 * A short pause before a line starts, so its first sound isn't lost: to the screen
 * settling, a sound effect playing at the same moment, or the speakers waking up.
 * Lines queued after another one follow on without it.
 */
const LEAD_IN_MS = 300;
let leadIn: ReturnType<typeof setTimeout> | null = null;

export const narration = $state({
  speakingId: null as string | null,
  available: typeof window !== 'undefined' && ('speechSynthesis' in window || recorded.size > 0),
  /** How loud the voice is right now (0–1), so Bit's mouth can follow it. */
  level: 0,
  /** Spoken guidance that isn't written on screen, shown as a caption while it plays. */
  caption: null as string | null,
});

// Development builds: lets screenshot scripts hold Bit's mouth open (window.__narration).
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { __narration: typeof narration }).__narration = narration;

// ---------------------------------------------------------------- voice level (lip-sync)

let actx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let source: MediaElementAudioSourceNode | null = null;
let raf = 0;
const samples = new Uint8Array(512);

/** Routes a clip through an analyser, when audio is already running (never risks silence). */
function track(clip: HTMLAudioElement): boolean {
  try {
    actx ??= new AudioContext();
    if (actx.state !== 'running') {
      wake(actx);
      return false;
    }
    if (!analyser) {
      analyser = actx.createAnalyser();
      analyser.fftSize = 512;
      analyser.connect(actx.destination);
    }
    source?.disconnect();
    source = actx.createMediaElementSource(clip);
    source.connect(analyser);
    return true;
  } catch {
    return false;
  }
}

/** Updates `narration.level` every frame while something is being read aloud. */
function followLevel(measured: boolean) {
  cancelAnimationFrame(raf);
  const started = performance.now();
  const step = () => {
    if (!narration.speakingId) {
      narration.level = 0;
      return;
    }
    let target: number;
    if (measured && analyser) {
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += ((v - 128) / 128) ** 2;
      target = Math.min(1, Math.sqrt(sum / samples.length) * 5);
    } else {
      // The system voice can't be measured: imitate the rhythm of speech.
      const t = (performance.now() - started) / 1000;
      target = 0.35 + 0.3 * Math.sin(t * 13) * Math.sin(t * 3.1 + 1);
    }
    narration.level += (target - narration.level) * 0.45;
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}

let voice: SpeechSynthesisVoice | null = null;
let audio: HTMLAudioElement | null = null;
const hasSystemVoice = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** The computer's own voice in the chosen accent (British or American), if it has one. */
function pickVoice(): SpeechSynthesisVoice | null {
  if (!hasSystemVoice) return null;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  const local = voices.filter((v) => v.localService);
  const pool = local.length ? local : voices;
  const lang = chosen === 'american' ? 'en-us' : 'en-gb';
  const preferred = chosen === 'american' ? ['Aria', 'Jenny', 'Samantha', 'Zira', 'Ava', 'Allison'] : ['Libby', 'Sonia', 'Serena', 'Kate', 'Hazel', 'Martha'];
  const inAccent = pool.filter((v) => v.lang.toLowerCase().replace('_', '-') === lang);
  for (const name of preferred) {
    const v = inAccent.find((x) => x.name.includes(name)) ?? pool.find((x) => x.name.includes(name));
    if (v) return v;
  }
  return inAccent[0] ?? pool.find((v) => v.lang === 'en-US') ?? pool[0] ?? null;
}

if (hasSystemVoice) {
  voice = pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voice = pickVoice();
  });
}

/** Called when a profile loads or changes its settings. */
export function setNarrationVoice(next: BitVoice) {
  if (next === chosen) return;
  chosen = next;
  voice = pickVoice();
}

/** The clip for a line in the chosen voice, or else the other voice's, if either exists. */
function clipUrl(text: string): string | null {
  const key = speechKey(text);
  const other: BitVoice = chosen === 'british' ? 'american' : 'british';
  for (const v of [chosen, other]) if (clips[v].keys.has(key)) return `${clips[v].dir}/${key}.ogg`;
  return null;
}

/** Holds a line the browser refused until the first tap, but not for ever: it would be stale. */
const STALE_MS = 8000;
function waitForTap(clip: HTMLAudioElement, start: () => void, give: () => void) {
  const off = () => {
    clearTimeout(timer);
    removeEventListener('pointerup', go, true);
    removeEventListener('keydown', go, true);
  };
  const go = () => {
    off();
    // What was tapped may say something itself, or leave this screen: that comes first.
    setTimeout(() => audio === clip && start(), 150);
  };
  const timer = setTimeout(() => {
    off();
    give();
  }, STALE_MS);
  addEventListener('pointerup', go, true);
  addEventListener('keydown', go, true);
}

/** Lines waiting to be read after the current one (see `say`). */
let queue: { text: string; id: string; tier: number; caption?: boolean }[] = [];

function finished(id: string) {
  if (narration.speakingId !== id) return;
  const nextLine = queue.shift();
  if (nextLine) {
    play(nextLine.text, nextLine.id, nextLine.tier, nextLine.caption, false);
    return;
  }
  narration.speakingId = null;
  narration.caption = null;
}

function systemSpeak(text: string, id: string, tier: number, pause = 0) {
  if (!hasSystemVoice) return finished(id);
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.rate = tier === 1 ? 0.92 : 1;
  u.pitch = 1.05;
  u.onend = u.onerror = () => finished(id);
  narration.speakingId = id;
  const start = () => {
    leadIn = null;
    speechSynthesis.speak(u);
    followLevel(false);
  };
  if (pause) leadIn = setTimeout(start, pause);
  else start();
}

/** True when this line has a recorded clip (Explorers only). */
export function isRecorded(text: string, tier = 1): boolean {
  return tier === 1 && recorded.has(speechKey(text));
}

/** `fresh` is false for a line that follows on from another, which needs no lead-in. */
function play(text: string, id: string, tier: number, caption = false, fresh = true) {
  narration.caption = caption ? text : null;
  if (import.meta.env.DEV) {
    // Lets the UI tour collect every line the app reads, and report any not yet recorded.
    const w = window as unknown as { __narrationLog?: Set<string>; __narrationMisses?: string[] };
    (w.__narrationLog ??= new Set()).add(text);
    if (tier === 1 && !isRecorded(text, tier)) (w.__narrationMisses ??= []).push(text);
  }
  const pause = fresh ? LEAD_IN_MS : 0;
  const url = tier === 1 ? clipUrl(text) : null;
  if (!url) return systemSpeak(text, id, tier, pause);
  const clip = new Audio(url);
  clip.preload = 'auto';
  audio = clip;
  narration.speakingId = id;
  const done = () => {
    if (audio !== clip) return;
    audio = null;
    finished(id);
  };
  clip.onended = done;
  clip.onerror = () => {
    if (audio !== clip) return;
    audio = null;
    systemSpeak(text, id, tier);
  };
  const start = () => {
    leadIn = null;
    if (audio !== clip) return;
    followLevel(track(clip));
    clip.play().catch((e: unknown) => {
      if (audio !== clip) return;
      // Browsers allow no sound until the first tap or key: hold the line until then.
      if (e instanceof DOMException && e.name === 'NotAllowedError') return waitForTap(clip, start, done);
      // Playback can be refused (e.g. no audio device): fall back quietly.
      audio = null;
      systemSpeak(text, id, tier);
    });
  };
  // The clip loads during the pause, so it starts the moment the pause ends.
  if (pause) leadIn = setTimeout(start, pause);
  else start();
}

/** Speaks `text` now (stopping anything else); `id` marks which block is being read so it can highlight. */
export function speak(text: string, id: string, tier = 1) {
  const clean = cleanSpeech(text);
  if (!narration.available || !clean) return;
  stopSpeaking();
  play(clean, id, tier);
}

/**
 * Reads one or more lines in order. With `after`, they wait until whatever is being
 * read now has finished (e.g. "Tap Next to keep going" after Bit's reaction).
 */
export function say(
  lines: string | string[],
  { id = 'voice', tier = 1, after = false, caption = false }: { id?: string; tier?: number; after?: boolean; caption?: boolean } = {},
) {
  const list = (Array.isArray(lines) ? lines : [lines]).map(cleanSpeech).filter(Boolean);
  if (!narration.available || !list.length) return;
  if (after && narration.speakingId) {
    queue.push(...list.map((text) => ({ text, id, tier, caption })));
    return;
  }
  stopSpeaking();
  queue = list.slice(1).map((text) => ({ text, id, tier, caption }));
  play(list[0], id, tier, caption);
}

export function stopSpeaking() {
  queue = [];
  if (leadIn) {
    clearTimeout(leadIn);
    leadIn = null;
  }
  if (audio) {
    audio.pause();
    audio = null;
  }
  if (hasSystemVoice) speechSynthesis.cancel();
  narration.speakingId = null;
  narration.caption = null;
}

export function toggleSpeak(text: string, id: string, tier = 1) {
  if (narration.speakingId === id) stopSpeaking();
  else speak(text, id, tier);
}

export function voiceName(): string {
  const c = clips[chosen];
  return `${chosen}: ${c.name ?? 'not recorded'} (${c.keys.size} lines) · system: ${voice?.name ?? 'none'}`;
}
