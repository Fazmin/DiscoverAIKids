import { describe, expect, it, vi } from 'vitest';
import { playAsMedia, wake } from './audio-output';

const context = (state: string) => ({ state, resume: vi.fn(() => Promise.resolve()) });

describe('sound on an iPad', () => {
  it('counts as playback, so silent mode does not mute it', () => {
    const audioSession = { type: 'auto' };
    const nav = { audioSession } as unknown as Navigator;
    playAsMedia({ nav });
    expect(audioSession.type).toBe('playback');
    playAsMedia({ nav, recording: true });
    expect(audioSession.type).toBe('play-and-record');
  });

  it('is left alone where there is no audio session', () => {
    expect(() => playAsMedia({ nav: {} as Navigator })).not.toThrow();
  });

  it.each(['suspended', 'interrupted'])('starts again when %s', (state) => {
    const ac = context(state);
    wake(ac as unknown as AudioContext);
    expect(ac.resume).toHaveBeenCalledOnce();
  });

  it.each(['running', 'closed'])('is not restarted when %s', (state) => {
    const ac = context(state);
    wake(ac as unknown as AudioContext);
    expect(ac.resume).not.toHaveBeenCalled();
  });

  it('copes when the iPad refuses to restart it', async () => {
    const ac = { state: 'interrupted', resume: () => Promise.reject(new Error('busy')) };
    expect(() => wake(ac as unknown as AudioContext)).not.toThrow();
    await Promise.resolve();
  });
});
