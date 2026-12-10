import { afterEach, expect, it, vi } from 'vitest';
import { mirrorVideoPreview } from './video-preview';

afterEach(() => vi.unstubAllGlobals());

it('mirrors advancing video frames without replaying, seeking, or creating another video', () => {
  let callback: FrameRequestCallback | undefined;
  const cancel = vi.fn();
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { callback = fn; return 7; });
  vi.stubGlobal('cancelAnimationFrame', cancel);
  const drawImage = vi.fn();
  const canvas = { width: 192, height: 108, getContext: () => ({ drawImage }) } as unknown as HTMLCanvasElement;
  const play = vi.fn();
  const video = { readyState: 2, videoWidth: 1280, currentTime: 12, play } as unknown as HTMLVideoElement;
  const onFrame = vi.fn();
  const cleanup = mirrorVideoPreview(() => video, canvas, onFrame);
  callback?.(100);
  expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 192, 108);
  callback?.(200);
  expect(drawImage).toHaveBeenCalledTimes(1);
  video.currentTime = 13;
  callback?.(300);
  expect(drawImage).toHaveBeenCalledTimes(2);
  expect(video.currentTime).toBe(13);
  expect(play).not.toHaveBeenCalled();
  cleanup();
  expect(cancel).toHaveBeenCalledWith(7);
});

it('keeps the poster while video has not decoded a frame', () => {
  let callback: FrameRequestCallback | undefined;
  vi.stubGlobal('document', { hidden: false });
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { callback = fn; return 1; });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const drawImage = vi.fn(), onFrame = vi.fn();
  const canvas = { getContext: () => ({ drawImage }) } as unknown as HTMLCanvasElement;
  const cleanup = mirrorVideoPreview(() => null, canvas, onFrame);
  callback?.(100);
  expect(drawImage).not.toHaveBeenCalled();
  expect(onFrame).not.toHaveBeenCalled();
  cleanup();
});