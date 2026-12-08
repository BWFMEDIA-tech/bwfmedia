import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlayerProvider, usePlayer, type PlayerTrack } from "./player-context";

vi.mock("@/lib/useSignedAudio", () => ({ getSignedAudioUrl: vi.fn(async (url: string) => url) }));
vi.mock("@/lib/useSignedAvatar", () => ({ preloadSignedImage: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } } }));
vi.mock("@/lib/play-counts.functions", () => ({ incrementTrackPlayCount: vi.fn(), updatePlaybackProgress: vi.fn() }));

class TestAudio {
  static current: TestAudio | undefined;
  src = "";
  currentTime = 0;
  volume = 0.8;
  paused = true;
  ended = false;
  duration = 180;
  listeners = new Map<string, () => void>();
  constructor() { TestAudio.current = this; }
  addEventListener(event: string, callback: () => void) { this.listeners.set(event, callback); }
  removeEventListener(event: string) { this.listeners.delete(event); }
  async play() { this.paused = false; this.listeners.get("play")?.(); }
  pause() { this.paused = true; this.listeners.get("pause")?.(); }
}

const tracks: PlayerTrack[] = ["first", "second", "third"].map((id) => ({ id, title: id, artist: "Test artist", audioUrl: `https://example.test/${id}.mp3` }));
let captured: ReturnType<typeof usePlayer> | undefined;
let renderer: ReactTestRenderer | undefined;
function Probe() { captured = usePlayer(); return null; }
function player() { if (!captured) throw new Error("Player not mounted"); return captured; }
function audio() { if (!TestAudio.current) throw new Error("Audio not mounted"); return TestAudio.current; }
async function start() {
  const first = tracks[0];
  if (!first) throw new Error("Missing first track");
  await act(async () => { player().openDetails(first, tracks); player().play(first, tracks); });
}

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", {});
  vi.stubGlobal("Audio", TestAudio);
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });
  await act(async () => { renderer = create(createElement(PlayerProvider, null, createElement(Probe))); });
});
afterEach(async () => {
  await act(async () => renderer?.unmount());
  captured = undefined;
  TestAudio.current = undefined;
  vi.unstubAllGlobals();
});

describe("same-player track transitions", () => {
  it("keeps repeated next skips aligned with audio instead of pausing the second song", async () => {
    await start();
    await act(async () => player().next());
    expect(player().track?.id).toBe("second");
    expect(player().detailTrack?.id).toBe("second");
    await act(async () => player().next());
    expect(player().track?.id).toBe("third");
    expect(player().detailTrack?.id).toBe("third");
    expect(audio().src).toBe("https://example.test/third.mp3");
    expect(audio().paused).toBe(false);
    expect(player().transitionDirection).toBe(1);
  });
  it("synchronizes previous with the reverse artwork direction", async () => {
    await start();
    await act(async () => player().next());
    await act(async () => player().prev());
    expect(player().track?.id).toBe("first");
    expect(player().detailTrack?.id).toBe("first");
    expect(player().transitionDirection).toBe(-1);
    expect(audio().paused).toBe(false);
  });
  it("keeps automatic song completion aligned with the open player", async () => {
    await start();
    await act(async () => audio().listeners.get("ended")?.());
    expect(player().detailTrack?.id).toBe("second");
    expect(player().track?.id).toBe("second");
    expect(audio().src).toBe("https://example.test/second.mp3");
  });
  it("does not reopen a closed player when skipping", async () => {
    await start();
    await act(async () => player().closeDetails());
    await act(async () => player().next());
    expect(player().detailTrack).toBeNull();
    expect(player().track?.id).toBe("second");
  });
  it("preserves the existing repeat-off queue boundary", async () => {
    await start();
    await act(async () => player().next());
    await act(async () => player().next());
    await act(async () => player().next());
    expect(player().track?.id).toBe("third");
    expect(audio().paused).toBe(false);
  });
});