// "Read to me". Explorer lines play recorded narration (a public-domain neural voice
// rendered ahead of time by scripts/build-narration.mjs, see docs/NARRATION.md).
// Anything without a recording, and all Innovator text, uses the computer's own
// offline voices (Web Speech API).

import manifest from './narration-manifest.json';
import { cleanSpeech, speechKey } from './narration-key.js';

const recorded = new Set<string>(manifest.keys);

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
      void actx.resume();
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

function pickVoice(): SpeechSynthesisVoice | null {
  if (!hasSystemVoice) return null;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  const local = voices.filter((v) => v.localService);
  const pool = local.length ? local : voices;
  const preferred = ['Aria', 'Jenny', 'Zira', 'Libby', 'Sonia', 'Samantha'];
  for (const name of preferred) {
    const v = pool.find((x) => x.name.includes(name));
    if (v) return v;
  }
  return pool.find((v) => v.lang === 'en-US') ?? pool[0] ?? null;
}

if (hasSystemVoice) {
  voice = pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voice = pickVoice();
  });
}

/** Lines waiting to be read after the current one (see `say`). */
let queue: { text: string; id: string; tier: number; caption?: boolean }[] = [];

function finished(id: string) {
  if (narration.speakingId !== id) return;
  const nextLine = queue.shift();
  if (nextLine) {
    play(nextLine.text, nextLine.id, nextLine.tier, nextLine.caption);
    return;
  }
  narration.speakingId = null;
  narration.caption = null;
}

function systemSpeak(text: string, id: string, tier: number) {
  if (!hasSystemVoice) return finished(id);
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.rate = tier === 1 ? 0.92 : 1;
  u.pitch = 1.05;
  u.onend = u.onerror = () => finished(id);
  narration.speakingId = id;
  speechSynthesis.speak(u);
  followLevel(false);
}

/** True when this line has a recorded clip (Explorers only). */
export function isRecorded(text: string, tier = 1): boolean {
  return tier === 1 && recorded.has(speechKey(text));
}

function play(text: string, id: string, tier: number, caption = false) {
  narration.caption = caption ? text : null;
  if (import.meta.env.DEV) {
    // Lets the UI tour collect every line the app reads, and report any not yet recorded.
    const w = window as unknown as { __narrationLog?: Set<string>; __narrationMisses?: string[] };
    (w.__narrationLog ??= new Set()).add(text);
    if (tier === 1 && !isRecorded(text, tier)) (w.__narrationMisses ??= []).push(text);
  }
  if (!isRecorded(text, tier)) return systemSpeak(text, id, tier);
  const clip = new Audio(`/narration/${speechKey(text)}.ogg`);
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
  followLevel(track(clip));
  clip.play().catch(() => {
    // Playback can be refused (e.g. no audio device): fall back quietly.
    if (audio === clip) {
      audio = null;
      systemSpeak(text, id, tier);
    }
  });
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
  return `${manifest.voice ?? 'none'} (recorded, ${recorded.size} lines) · system: ${voice?.name ?? 'none'}`;
}
