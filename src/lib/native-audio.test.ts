import { describe, expect, it, vi } from 'vitest';
vi.mock('@tunevio/native-audio-session', () => ({ TunevioAudioSession: { activate: vi.fn() } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'web', isPluginAvailable: () => false } }));
import { activateNativeMusic, isLiveProductionPath } from './native-audio';
import { TunevioAudioSession } from '@tunevio/native-audio-session';
describe('native music isolation', () => {
  it('does not activate the native audio session on the website', async () => { await activateNativeMusic(); expect(TunevioAudioSession.activate).not.toHaveBeenCalled(); });
  it.each(['/stream-studio', '/mic-drop', '/live-stage/room', '/stream/room', '/stage/room', '/play/room', '/play', '/broadcast/room', '/go-live'])('keeps %s under live production ownership', (path) => { expect(isLiveProductionPath(path)).toBe(true); });
  it.each(['/home', '/pricing', '/artist/123', '/library'])('allows music-session controls on %s', (path) => { expect(isLiveProductionPath(path)).toBe(false); });
});
