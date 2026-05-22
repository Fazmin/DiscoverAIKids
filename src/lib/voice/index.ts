// Spoken guidance and encouragement, so a child who can't read yet still knows what
// to do next. Every line lives in lines.json (or is built from content, see
// spokenLines in narration-key.js) so it can be recorded ahead of time.

import { lineFor } from '$lib/narration-key.js';
import { say } from '$lib/narration.svelte';
import { session } from '$lib/state/session.svelte';
import LINES from './lines.json';

export { LINES, lineFor };

/**
 * Says something when read-aloud is on (Explorers have it on by default). Before anyone
 * is signed in (the picker, making a profile) it speaks too: that's when a non-reader
 * most needs help.
 */
export function voice(lines: string | string[], { after = false, id = 'voice' }: { after?: boolean; id?: string } = {}) {
  const p = session.profile;
  if (p && !p.settings.narration) return;
  // Guidance isn't written on screen, so it gets a caption (for children who can't hear it).
  say(lines, { tier: p?.tier ?? 1, after, id, caption: true });
}

/** A gentle variety: picks a line by a seed, so the same moment doesn't always sound the same. */
export function pick(list: string[], seed = Math.floor(Math.random() * 1000)): string {
  return list[Math.abs(seed) % list.length];
}
