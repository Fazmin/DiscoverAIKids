// How the app's sound reaches the speakers on an iPad. Does nothing elsewhere.

type AudioSession = { type: string };

/**
 * iPadOS treats Web Audio on its own as background sound, which silent mode mutes, but plays
 * recorded clips regardless: Bit would speak while every chime and activity sound stayed
 * silent. This makes all of the app's sound count as playback. The volume buttons and the
 * app's own Sounds and Read aloud switches still apply. Recording needs `recording`, as the
 * microphone is refused while only playback is allowed.
 */
export function playAsMedia({ recording = false, nav = navigator }: { recording?: boolean; nav?: Navigator } = {}) {
  const audioSession = (nav as Navigator & { audioSession?: AudioSession }).audioSession;
  if (!audioSession) return;
  try {
    audioSession.type = recording ? 'play-and-record' : 'playback';
  } catch {
    /* an older WebKit: sound still works outside silent mode */
  }
}

/**
 * Starts a paused context again. As well as `suspended`, WebKit has `interrupted`: the iPad
 * was locked, or a call or Siri took over the speakers.
 */
export function wake(ac: AudioContext) {
  if (ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => {});
}
