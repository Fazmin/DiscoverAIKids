// Soft interface sounds, synthesised with Web Audio so the app ships no audio
// files for them. Short, quiet and never startling.

let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function audio(): AudioContext | null {
  if (!enabled || typeof AudioContext === 'undefined') return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'sine', peak = 0.06) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export const sfx = {
  /** A tap or step forward. */
  pop: () => tone(660, 0, 0.09, 'triangle', 0.045),
  /** Something went right. */
  chime: () => {
    tone(784, 0, 0.18);
    tone(1175, 0.08, 0.26);
  },
  /** Not quite: gentle and low, never a buzzer. */
  soft: () => {
    tone(392, 0, 0.16, 'triangle', 0.04);
    tone(330, 0.1, 0.2, 'triangle', 0.035);
  },
  /** A badge or a finished lesson. */
  fanfare: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.32, 'triangle', 0.05));
  },
};
