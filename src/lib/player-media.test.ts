import { describe, expect, it, vi } from 'vitest';
import { claimMedia, playbackFailureMessage, settleWithin } from './player-media';
describe('single media ownership', () => {
  it('pauses audio before video takes ownership without changing its position', () => {
    const audio = { pause: vi.fn(), currentTime: 42 };
    const video = { pause: vi.fn(), currentTime: 17 };
    claimMedia(video as unknown as HTMLMediaElement, audio as unknown as HTMLMediaElement);
    expect(audio.pause).toHaveBeenCalledOnce();
    expect(video.pause).not.toHaveBeenCalled();
    expect(audio.currentTime).toBe(42);
    expect(video.currentTime).toBe(17);
  });
  it('stops video when audio takes over', () => {
    const video = { pause: vi.fn(), currentTime: 12 };
    const audio = { pause: vi.fn(), currentTime: 0 };
    claimMedia(audio as unknown as HTMLMediaElement, video as unknown as HTMLMediaElement);
    expect(video.pause).toHaveBeenCalledOnce();
    expect(audio.pause).not.toHaveBeenCalled();
  });
  it('does not interrupt the same source when reopening or changing display mode', () => {
    const video = { pause: vi.fn(), currentTime: 27 };
    claimMedia(video as unknown as HTMLMediaElement, video as unknown as HTMLMediaElement);
    expect(video.pause).not.toHaveBeenCalled();
    expect(video.currentTime).toBe(27);
  });
});

describe('starting a song', () => {
  it('does not wait on audio setup that fails', async () => {
    await expect(settleWithin(Promise.reject(new Error('plugin missing')), 1500)).resolves.toBeUndefined();
  });
  it('stops waiting for audio setup that never answers', async () => {
    vi.useFakeTimers();
    const done = vi.fn();
    void settleWithin(new Promise(() => {}), 1500).then(done);
    await vi.advanceTimersByTimeAsync(1499);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
  it('tells the listener when the phone blocks playback, and stays quiet when another song replaced it', () => {
    const blocked = Object.assign(new Error('blocked'), { name: 'NotAllowedError' });
    const replaced = Object.assign(new Error('aborted'), { name: 'AbortError' });
    expect(playbackFailureMessage(blocked)).toBe('Tap play again to start the music.');
    expect(playbackFailureMessage(replaced)).toBe('');
  });
});
