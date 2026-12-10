import type { PluginListenerHandle } from '@capacitor/core';
export interface NativeAudioSession {
  activate(): Promise<void>;
  update(options: { title: string; artist: string; artwork: string; playing: boolean; position: number; duration: number }): Promise<void>;
  clear(): Promise<void>;
  addListener(event: 'command', callback: (event: { action: 'play' | 'pause' | 'next' | 'previous' | 'seek'; position?: number }) => void): Promise<PluginListenerHandle>;
}
export declare const TunevioAudioSession: NativeAudioSession;
