import { describe, expect, it } from 'vitest';
import { isLiveProductionPath } from './native-audio';
describe('native music isolation', () => {
  it.each(['/stream-studio', '/mic-drop', '/live-stage/room', '/stream/room', '/stage/room', '/play/room', '/play', '/broadcast/room', '/go-live'])('keeps %s under live production ownership', (path) => { expect(isLiveProductionPath(path)).toBe(true); });
  it.each(['/home', '/pricing', '/artist/123', '/library'])('allows music-session controls on %s', (path) => { expect(isLiveProductionPath(path)).toBe(false); });
});
