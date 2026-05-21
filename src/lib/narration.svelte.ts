// "Read to me": narration with the computer's own offline voices (Web Speech API).
// Recorded narration audio replaces this in Phase 2; the interface stays the same.

export const narration = $state({
  speakingId: null as string | null,
  available: typeof window !== 'undefined' && 'speechSynthesis' in window,
});

let voice: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (!narration.available) return null;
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

if (narration.available) {
  voice = pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voice = pickVoice();
  });
}

/** Speaks `text`; `id` marks which block is being read so it can highlight. */
export function speak(text: string, id: string, tier = 1) {
  if (!narration.available || !text.trim()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ''));
  if (voice) u.voice = voice;
  u.rate = tier === 1 ? 0.92 : 1;
  u.pitch = 1.05;
  u.onend = u.onerror = () => {
    if (narration.speakingId === id) narration.speakingId = null;
  };
  narration.speakingId = id;
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
  if (!narration.available) return;
  speechSynthesis.cancel();
  narration.speakingId = null;
}

export function toggleSpeak(text: string, id: string, tier = 1) {
  if (narration.speakingId === id) stopSpeaking();
  else speak(text, id, tier);
}

export function voiceName(): string {
  return voice?.name ?? 'none';
}
