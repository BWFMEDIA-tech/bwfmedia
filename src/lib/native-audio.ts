import { Capacitor } from '@capacitor/core';
import { TunevioAudioSession } from '@tunevio/native-audio-session';

export function hasNativeMusicSession(): boolean {
  return Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('TunevioAudioSession');
}

export function isLiveProductionPath(path: string): boolean {
  return /^\/(stream-studio|mic-drop|live-stage|stream|stage)(\/|$)/.test(path) || /^\/play\/[^/]+/.test(path);
}

export async function activateNativeMusic(): Promise<void> {
  if (!hasNativeMusicSession() || isLiveProductionPath(window.location.pathname)) return;
  await TunevioAudioSession.activate();
}

export { TunevioAudioSession };
