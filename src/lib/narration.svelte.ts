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
});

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

function finished(id: string) {
  if (narration.speakingId === id) narration.speakingId = null;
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
}

/** True when this line has a recorded clip (Explorers only). */
export function isRecorded(text: string, tier = 1): boolean {
  return tier === 1 && recorded.has(speechKey(text));
}

/** Speaks `text`; `id` marks which block is being read so it can highlight. */
export function speak(text: string, id: string, tier = 1) {
  const clean = cleanSpeech(text);
  if (!narration.available || !clean) return;
  stopSpeaking();
  if (!isRecorded(clean, tier)) {
    if (tier === 1 && import.meta.env.DEV) {
      // Lets the UI tour report lines that still need recording.
      const w = window as unknown as { __narrationMisses?: string[] };
      (w.__narrationMisses ??= []).push(clean);
    }
    return systemSpeak(clean, id, tier);
  }
  const clip = new Audio(`/narration/${speechKey(clean)}.ogg`);
  audio = clip;
  narration.speakingId = id;
  const done = () => {
    if (audio !== clip) return;
    audio = null;
    finished(id);
  };
  clip.onended = done;
  clip.onerror = () => {
    done();
    systemSpeak(clean, id, tier);
  };
  clip.play().catch(() => {
    // Playback can be refused (e.g. no audio device): fall back quietly.
    if (audio === clip) {
      audio = null;
      systemSpeak(clean, id, tier);
    }
  });
}

export function stopSpeaking() {
  if (audio) {
    audio.pause();
    audio = null;
  }
  if (hasSystemVoice) speechSynthesis.cancel();
  narration.speakingId = null;
}

export function toggleSpeak(text: string, id: string, tier = 1) {
  if (narration.speakingId === id) stopSpeaking();
  else speak(text, id, tier);
}

export function voiceName(): string {
  return `${manifest.voice ?? 'none'} (recorded, ${recorded.size} lines) · system: ${voice?.name ?? 'none'}`;
}
