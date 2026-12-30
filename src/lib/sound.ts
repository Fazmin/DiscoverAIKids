// Interface sounds, synthesised with Web Audio so the app ships no audio files for
// them. They are small musical moments (marimba and bell tones on a major
// pentatonic scale, through a soft room echo): warm, quiet and never startling. A
// "not quite" is a gentle two-note phrase, never a buzzer.

import { wake } from './audio-output';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

export function soundEnabled() {
  return enabled;
}

/** A soft room: a short burst of decaying noise used as a reverb impulse. */
function roomImpulse(ac: AudioContext, seconds = 1.4): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = rand() * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

function audio(): { ac: AudioContext; out: AudioNode } | null {
  if (!enabled || typeof AudioContext === 'undefined') return null;
  if (!ctx) {
    ctx = new AudioContext();
    // dry + wet (room) → gentle compressor → speakers
    master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    const verb = ctx.createConvolver();
    verb.buffer = roomImpulse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    master.connect(comp);
    master.connect(verb).connect(wet).connect(comp);
    comp.connect(ctx.destination);
  }
  wake(ctx);
  return { ac: ctx, out: master! };
}

// Notes (Hz) on C major pentatonic, the friendliest scale.
const N = { C4: 261.63, E4: 329.63, G4: 392, A4: 440, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760, C7: 2093 };

type Voice = { freq: number; at?: number; dur?: number; peak?: number; pan?: number };

function env(ac: AudioContext, g: GainNode, t: number, peak: number, dur: number, attack = 0.006) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function out(ac: AudioContext, dest: AudioNode, pan = 0): AudioNode {
  if (!pan || typeof ac.createStereoPanner !== 'function') return dest;
  const p = ac.createStereoPanner();
  p.pan.value = pan;
  p.connect(dest);
  return p;
}

/** A marimba-like note: a warm fundamental and a quickly fading bright partial. */
function marimba({ freq, at = 0, dur = 0.5, peak = 0.12, pan = 0 }: Voice) {
  const a = audio();
  if (!a) return;
  const { ac, out: dest } = a;
  const t = ac.currentTime + at;
  const o = out(ac, dest, pan);
  for (const [mult, level, d] of [
    [1, 1, dur],
    [4, 0.28, dur * 0.25],
    [10, 0.06, dur * 0.08],
  ] as const) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * mult, t);
    env(ac, g, t, peak * level, d, 0.004);
    osc.connect(g).connect(o);
    osc.start(t);
    osc.stop(t + d + 0.05);
  }
}

/** A soft bell: FM synthesis with an inharmonic shimmer that fades first. */
function bell({ freq, at = 0, dur = 1.2, peak = 0.08, pan = 0 }: Voice) {
  const a = audio();
  if (!a) return;
  const { ac, out: dest } = a;
  const t = ac.currentTime + at;
  const carrier = ac.createOscillator();
  const mod = ac.createOscillator();
  const modGain = ac.createGain();
  const g = ac.createGain();
  carrier.type = 'sine';
  mod.type = 'sine';
  carrier.frequency.setValueAtTime(freq, t);
  mod.frequency.setValueAtTime(freq * 3.5, t);
  modGain.gain.setValueAtTime(freq * 1.6, t);
  modGain.gain.exponentialRampToValueAtTime(freq * 0.05, t + dur * 0.6);
  mod.connect(modGain).connect(carrier.frequency);
  env(ac, g, t, peak, dur, 0.003);
  carrier.connect(g).connect(out(ac, dest, pan));
  carrier.start(t);
  mod.start(t);
  carrier.stop(t + dur + 0.05);
  mod.stop(t + dur + 0.05);
}

/** A round little bubble: a sine that glides up quickly. */
function bubble(at = 0, from = 420, to = 900, peak = 0.09) {
  const a = audio();
  if (!a) return;
  const { ac, out: dest } = a;
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + 0.07);
  env(ac, g, t, peak, 0.12, 0.004);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + 0.16);
}

/** A soft "whoosh" of filtered air, for moving to the next screen. */
function whoosh(at = 0, peak = 0.05) {
  const a = audio();
  if (!a) return;
  const { ac, out: dest } = a;
  const t = ac.currentTime + at;
  const len = Math.floor(ac.sampleRate * 0.35);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 3;
  for (let i = 0; i < len; i++) data[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(500, t);
  bp.frequency.exponentialRampToValueAtTime(2600, t + 0.3);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.12);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
  src.connect(bp).connect(g).connect(dest);
  src.start(t);
}

/** A sprinkle of tiny high bells, like glitter. */
function glitter(at = 0, count = 6, peak = 0.035) {
  const notes = [N.C6, N.E6, N.G6, N.A6, N.C7, N.D6];
  for (let i = 0; i < count; i++) {
    bell({ freq: notes[(i * 3) % notes.length], at: at + i * 0.055 + (i % 2) * 0.02, dur: 0.6, peak, pan: i % 2 ? 0.35 : -0.35 });
  }
}

export const sfx = {
  /** A tap or a choice: a little bubble. */
  pop: () => bubble(),
  /** Picking something up. */
  select: () => marimba({ freq: N.E5, dur: 0.3, peak: 0.09 }),
  /** Putting something down. */
  drop: () => marimba({ freq: N.C5, dur: 0.35, peak: 0.1 }),
  /** Something went right: two rising bells. */
  chime: () => {
    bell({ freq: N.G5, peak: 0.07, dur: 0.9 });
    bell({ freq: N.C6, at: 0.09, peak: 0.08, dur: 1.1 });
  },
  /** Not quite: a soft, friendly "hmm" (two low marimba notes), never a buzzer. */
  soft: () => {
    marimba({ freq: N.E4, dur: 0.35, peak: 0.08 });
    marimba({ freq: N.C4, at: 0.16, dur: 0.45, peak: 0.07 });
  },
  /** Moving to the next screen. */
  whoosh: () => whoosh(),
  /** An activity's goal reached: a happy rising arpeggio. */
  complete: () => {
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => marimba({ freq: f, at: i * 0.08, dur: 0.6, peak: 0.1, pan: -0.3 + i * 0.2 }));
    bell({ freq: N.E6, at: 0.32, dur: 1.2, peak: 0.05 });
  },
  /** A finished lesson: a little tune with sparkle on top. */
  fanfare: () => {
    const tune: [number, number][] = [
      [N.C5, 0],
      [N.E5, 0.12],
      [N.G5, 0.24],
      [N.E5, 0.36],
      [N.G5, 0.48],
      [N.C6, 0.6],
    ];
    tune.forEach(([f, at], i) => marimba({ freq: f, at, dur: i === tune.length - 1 ? 1.1 : 0.4, peak: 0.11 }));
    [N.C4, N.E4, N.G4].forEach((f) => bell({ freq: f * 2, at: 0.6, dur: 1.6, peak: 0.035 }));
    glitter(0.7, 6);
  },
  /** A new sticker or badge: a harp-like run up, then a bright bell. */
  sticker: () => {
    [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.D6, N.E6].forEach((f, i) => marimba({ freq: f, at: i * 0.045, dur: 0.5, peak: 0.07, pan: -0.4 + i * 0.1 }));
    bell({ freq: N.G6, at: 0.4, dur: 1.4, peak: 0.07 });
    glitter(0.45, 5, 0.03);
  },
  /** A new rank: the run twice, higher, and a warm chord. */
  levelUp: () => {
    [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6].forEach((f, i) => marimba({ freq: f, at: i * 0.06, dur: 0.6, peak: 0.08 }));
    [N.C5, N.E5, N.G5, N.C6].forEach((f) => bell({ freq: f, at: 0.4, dur: 1.8, peak: 0.04 }));
    glitter(0.5, 8, 0.03);
  },
  /** Something unlocked for Bit: a twinkly "ta-da". */
  unlock: () => {
    bell({ freq: N.E6, peak: 0.06, dur: 0.8 });
    bell({ freq: N.A6, at: 0.1, peak: 0.06, dur: 0.9 });
    glitter(0.18, 6, 0.03);
  },
  /** One quiz star appearing (0, 1, 2 climb in pitch). */
  star: (i = 0) => bell({ freq: [N.C6, N.E6, N.G6][Math.min(2, i)], peak: 0.07, dur: 1, pan: (i - 1) * 0.3 }),
};
