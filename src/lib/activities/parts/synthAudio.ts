// Plays sounds made in code (World 4). Follows the child's "Sounds" setting, the same
// one `$lib/sound` follows, and never uses the microphone.

import { wake } from '$lib/audio-output';
import { session } from '$lib/state/session.svelte';

/** True unless the child turned sounds off (the default for a new profile is on). */
export const soundsOn = () => session.profile?.settings.sound ?? true;

/** The rate sounds are made at; Web Audio converts it to the device's own. */
export const SAMPLE_RATE = 22050;

let ctx: AudioContext | null = null;

/** Plays samples between -1 and 1. Quiet by default; does nothing when sounds are off. */
export function playSamples(samples: ArrayLike<number>, sampleRate = SAMPLE_RATE, volume = 0.3) {
  if (!soundsOn() || typeof AudioContext === 'undefined' || samples.length === 0) return;
  try {
    ctx ??= new AudioContext();
    wake(ctx);
    const buf = ctx.createBuffer(1, samples.length, sampleRate);
    buf.getChannelData(0).set(samples);
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.buffer = buf;
    src.connect(gain).connect(ctx.destination);
    src.start();
  } catch {
    // No audio device: the waves are still drawn.
  }
}
