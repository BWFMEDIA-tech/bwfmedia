import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlayerProvider, usePlayer, type PlayerTrack } from "./player-context";
import { DEFAULT_PREFERENCES, setPreferences } from "./app-preferences";

const signing = vi.hoisted(() => ({ ready: new Set<string>(), prewarmed: [] as string[] }));
vi.mock("@/lib/useSignedAudio", () => ({
  getSignedAudioUrl: vi.fn(async (url: string) => url),
  peekSignedAudioUrl: (url: string) => (signing.ready.has(url) ? url : null),
  prewarmAudio: vi.fn(async (url: string) => { signing.prewarmed.push(url); }),
  cancelAudioPrewarm: vi.fn(),
}));
vi.mock("@/lib/useSignedAvatar", () => ({ preloadSignedImage: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } } }));
vi.mock("@/lib/play-counts.functions", () => ({ incrementTrackPlayCount: vi.fn(), updatePlaybackProgress: vi.fn() }));
const reported = vi.hoisted(() => ({ issue: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/playback-diagnostics.functions", () => ({ reportPlaybackIssue: reported.issue }));
vi.mock("@tunevio/native-audio-session", () => ({ TunevioAudioSession: { activate: vi.fn(() => { throw new Error("music must not start an app audio session"); }) } }));
vi.mock("@/lib/video-urls", () => ({ signVideoPath: vi.fn(async (url: string) => url) }));

class TestAudio {
  static current: TestAudio | undefined;
  src = "";
  currentTime = 0;
  volume = 0.8;
  paused = true;
  ended = false;
  duration = 180;
  listeners = new Map<string, () => void>();
  constructor() { if (new.target === TestAudio) TestAudio.current = this; }
  addEventListener(event: string, callback: () => void) { this.listeners.set(event, callback); }
  removeEventListener(event: string) { this.listeners.delete(event); }
  async play() { this.paused = false; this.listeners.get("play")?.(); }
  pause() { this.paused = true; this.listeners.get("pause")?.(); }
}

class TestVideo extends TestAudio {
  playsInline = true;
  preload = "metadata";
  className = "";
  setAttribute() {}
  remove() {}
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
  vi.stubGlobal("document", { createElement: () => new TestVideo() });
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
  it("keeps audio-to-video transitions in the shared queue without reopening details", async () => {
    const first = tracks[0];
    if (!first) throw new Error("Missing first track");
    const video: PlayerTrack = { id: "video", title: "Uploaded video", artist: "Test artist", audioUrl: "", mediaType: "video", videoUrl: "artist/video.mp4" };
    await act(async () => player().play(first, [first, video]));
    await act(async () => player().next());
    expect(player().track?.id).toBe("video");
    expect(player().videoMode).toBe(true);
    expect(player().duration).toBe(0);
    expect(player().detailTrack).toBeNull();
    expect(audio().paused).toBe(true);
    await act(async () => player().prev());
    expect(player().track?.id).toBe("first");
    expect(player().videoMode).toBe(false);
  });
});
describe("shared video canvas handoff", () => {
  function host() {
    const h: { children: unknown[]; isConnected: boolean; appendChild: (el: { parentElement?: unknown }) => void } = { children: [], isConnected: true, appendChild(el) { el.parentElement = h; } };
    return h;
  }
  it("returns the video to the page after the full player closes, every time", async () => {
    const page = host();
    const releasePage = player().mountVideo(page as unknown as HTMLElement);
    const video = player().getVideoElement() as unknown as { parentElement?: unknown };
    expect(video.parentElement).toBe(page);
    for (let i = 0; i < 10; i++) {
      const modal = host();
      const releaseModal = player().mountVideo(modal as unknown as HTMLElement);
      expect(video.parentElement).toBe(modal);
      releaseModal();
      expect(video.parentElement).toBe(page);
    }
    releasePage();
  });
  it("minimizes the same playing video ten times without skipping, seeking or reloading", async () => {
    const first: PlayerTrack = { id: "video-one", title: "First video", artist: "Artist", audioUrl: "", mediaType: "video", videoUrl: "artist/first.mp4" };
    const second: PlayerTrack = { ...first, id: "video-two", videoUrl: "artist/second.mp4" };
    await act(async () => player().play(first, [first, second]));
    const video = player().getVideoElement();
    if (!video) throw new Error("Video not mounted");
    video.currentTime = 24;
    const playSpy = vi.spyOn(video, "play");
    const mini = host();
    const releaseMini = player().mountVideo(mini as unknown as HTMLElement, 0);
    for (let i = 0; i < 10; i++) {
      const modal = host();
      const releaseModal = player().mountVideo(modal as unknown as HTMLElement);
      await act(async () => player().openDetails(first, [first, second]));
      expect(video.parentElement).toBe(modal);
      await act(async () => player().closeDetails());
      releaseModal();
      expect(video.parentElement).toBe(mini);
      expect(player().getVideoElement()).toBe(video);
      expect(player().track?.id).toBe("video-one");
      expect(player().queue.map(t => t.id)).toEqual(["video-one", "video-two"]);
      expect(video.src).toBe("artist/first.mp4");
      expect(video.currentTime).toBe(24);
      expect(video.paused).toBe(false);
    }
    expect(playSpy).not.toHaveBeenCalled();
    releaseMini();
  });
  it("does not let a newly mounted mini preview steal the full player's video", () => {
    const modal = host(), mini = host();
    const releaseModal = player().mountVideo(modal as unknown as HTMLElement);
    const releaseMini = player().mountVideo(mini as unknown as HTMLElement, 0);
    expect(player().getVideoElement()?.parentElement).toBe(modal);
    releaseModal();
    expect(player().getVideoElement()?.parentElement).toBe(mini);
    releaseMini();
  });
});

describe("starting a song in the iPhone app", () => {
  it("starts the song without opening a second app audio session", async () => {
    await start();
    expect(audio().src).toBe("https://example.test/first.mp3");
    expect(audio().paused).toBe(false);
    expect(player().track?.id).toBe("first");
    expect(player().isPlaying).toBe(true);
  });

  it("reports a refused start with the steps taken, and tells the listener", async () => {
    vi.stubGlobal("window", { location: { pathname: "/home" } });
    vi.stubGlobal("navigator", { userAgent: "iPhone TunevioApp" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const real = TestAudio.prototype.play;
    TestAudio.prototype.play = async function (this: TestAudio) {
      if (this.src.startsWith("data:")) return;
      throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
    };
    try { await start(); } finally { TestAudio.prototype.play = real; warn.mockRestore(); }
    expect(player().playbackError).toBe("Tap play again to start the music.");
    expect(player().isPlaying).toBe(false);
    expect(reported.issue).toHaveBeenCalledOnce();
    const sent = (reported.issue.mock.calls[0] as unknown as [{ data: { reason: string; inApp: boolean; trackId: string; steps: { step: string }[] } }])[0].data;
    expect(sent.reason).toBe("play-rejected");
    expect(sent.inApp).toBe(true);
    expect(sent.trackId).toBe("first");
    expect(sent.steps.map((step) => step.step)).toEqual(expect.arrayContaining(["tap", "link", "play-called", "play-failed"]));
  });
});

describe("starting songs without a wait", () => {
  afterEach(() => { signing.ready.clear(); signing.prewarmed.length = 0; });

  it("gets the next song ready once the current one is audible", async () => {
    await start();
    await act(async () => audio().listeners.get("playing")?.());
    expect(signing.prewarmed).toEqual(["https://example.test/second.mp3"]);
  });

  it("does not prepare a next song after the last one in the queue", async () => {
    const last = tracks[2];
    if (!last) throw new Error("Missing last track");
    await act(async () => player().play(last, tracks));
    await act(async () => audio().listeners.get("playing")?.());
    expect(signing.prewarmed).toEqual([]);
  });

  it("starts a prepared song directly, without the silent starter clip", async () => {
    signing.ready.add("https://example.test/first.mp3");
    const sources: string[] = [];
    const real = TestAudio.prototype.play;
    TestAudio.prototype.play = async function (this: TestAudio) { sources.push(this.src); return real.call(this); };
    try { await start(); } finally { TestAudio.prototype.play = real; }
    expect(sources).toEqual(["https://example.test/first.mp3"]);
  });
});


describe("playback settings", () => {
  afterEach(() => { setPreferences(DEFAULT_PREFERENCES); signing.prewarmed.length = 0; });

  it("stops at the end of a song when Autoplay is off", async () => {
    setPreferences({ autoplay: false });
    await start();
    await act(async () => audio().listeners.get("ended")?.());
    expect(player().track?.id).toBe("first");
    expect(player().isPlaying).toBe(false);
  });

  it("does not load the next song early when Gapless is off or Data Saver is on", async () => {
    setPreferences({ gapless: false });
    await start();
    await act(async () => audio().listeners.get("playing")?.());
    setPreferences({ gapless: true, audioQuality: "data_saver" });
    await act(async () => audio().listeners.get("playing")?.());
    expect(signing.prewarmed).toEqual([]);
  });

  it("sleep timer set to the end of the song stops there and turns itself off", async () => {
    await start();
    await act(async () => player().setSleepTimer("track"));
    expect(player().sleepTimer.endOfTrack).toBe(true);
    await act(async () => audio().listeners.get("ended")?.());
    expect(player().track?.id).toBe("first");
    expect(player().isPlaying).toBe(false);
    expect(player().sleepTimer).toEqual({ endsAt: null, endOfTrack: false });
  });

  it("sleep timer pauses the music after the chosen minutes", async () => {
    vi.useFakeTimers();
    try {
      await start();
      await act(async () => audio().listeners.get("playing")?.());
      await act(async () => player().setSleepTimer(15));
      await act(async () => { vi.advanceTimersByTime(15 * 60_000 - 1000); });
      expect(audio().paused).toBe(false);
      await act(async () => { vi.advanceTimersByTime(1000); });
      expect(audio().paused).toBe(true);
    } finally { vi.useRealTimers(); }
  });
});
