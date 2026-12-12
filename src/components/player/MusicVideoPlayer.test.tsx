import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickVideoHost, useVideoSession, VideoSessionProvider, type SessionVideo } from "@/lib/video-session";

const mocks = vi.hoisted(() => ({
  player: { isPlaying: false, pause: vi.fn(), play: vi.fn(), queue: ["saved-song"], track: { id: "saved-song" }, progress: 42 },
  sign: vi.fn(async (path: string | null) => path ? `https://media.example.test/${path}` : null),
}));
vi.mock("@/lib/player-context", () => ({ usePlayer: () => mocks.player }));
vi.mock("@/lib/video-urls", () => ({ signVideoPath: mocks.sign }));

type Container = { name: string; isConnected: boolean; appendChild: (node: FakeVideo) => void };
class FakeVideo {
  listeners: Record<string, () => void> = {};
  attributes: Record<string, string> = {};
  parentElement: Container | null = null;
  paused = true;
  currentTime = 0;
  controls = false;
  playsInline = false;
  preload = "";
  className = "";
  poster = "";
  loads = 0;
  get src() { return this.attributes["src"] ?? ""; }
  set src(value: string) { this.attributes["src"] = value; }
  addEventListener(name: string, handler: () => void) { this.listeners[name] = handler; }
  setAttribute(name: string, value: string) { this.attributes[name] = value; }
  getAttribute(name: string) { return this.attributes[name] ?? null; }
  removeAttribute(name: string) { delete this.attributes[name]; }
  load() { this.loads += 1; this.currentTime = 0; }
  pause() { if (!this.paused) { this.paused = true; this.listeners["pause"]?.(); } }
  play() { this.paused = false; this.listeners["play"]?.(); return Promise.resolve(); }
}
function container(name: string): Container {
  const self: Container = { name, isConnected: true, appendChild: (node) => { node.parentElement = self; } };
  return self;
}
const asElement = (value: Container) => value as unknown as HTMLElement;

let video: FakeVideo;
let session: ReturnType<typeof useVideoSession>;
let renderer: ReactTestRenderer | undefined;
function Probe() { session = useVideoSession(); return null; }
const clip: SessionVideo = { id: "video-1", title: "Uploaded video", storagePath: "artist/video.mp4", thumbnailPath: null };
const tree = () => createElement(VideoSessionProvider, null, createElement(Probe));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  video = new FakeVideo();
  vi.stubGlobal("document", { createElement: () => video });
  mocks.player.isPlaying = false;
  mocks.player.pause.mockClear();
  mocks.player.play.mockClear();
  mocks.sign.mockClear();
  await act(async () => { renderer = create(tree()); });
});
afterEach(async () => { await act(async () => renderer?.unmount()); renderer = undefined; vi.useRealTimers(); vi.unstubAllGlobals(); });

/** Opens the clip on the full page with the mini player already mounted, then starts it. */
async function startOnPage() {
  const mini = container("mini"), page = container("page");
  let leavePage = () => {};
  await act(async () => {
    session.mount(asElement(mini), 0);
    leavePage = session.mount(asElement(page), 1);
    session.open(clip);
  });
  await act(async () => { await video.play(); });
  video.currentTime = 17;
  return { mini, page, leavePage };
}

describe("dedicated video playback", () => {
  it("pauses music without replacing its song, queue or progress when video starts", async () => {
    await startOnPage();
    expect(mocks.player.pause).toHaveBeenCalledOnce();
    expect(mocks.player.play).not.toHaveBeenCalled();
    expect(mocks.player.track.id).toBe("saved-song");
    expect(mocks.player.queue).toEqual(["saved-song"]);
    expect(mocks.player.progress).toBe(42);
  });
  it("pauses the video at its current position when music resumes", async () => {
    await startOnPage();
    mocks.player.isPlaying = true;
    await act(async () => renderer?.update(tree()));
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBe(17);
  });
  it("uses the existing media signer rather than the raw upload path", async () => {
    await startOnPage();
    expect(mocks.sign).toHaveBeenCalledWith("artist/video.mp4");
    expect(video.src).toBe("https://media.example.test/artist/video.mp4");
  });
});

describe("video mini player", () => {
  it("prefers the full page over the mini player", () => {
    const mini = { container: asElement(container("mini")), priority: 0 }, page = { container: asElement(container("page")), priority: 1 };
    expect(pickVideoHost([page, mini])).toBe(page);
    expect(pickVideoHost([mini])).toBe(mini);
    expect(pickVideoHost([])).toBeNull();
  });
  it("keeps the same playback when minimized and expanded repeatedly", async () => {
    const { mini, page, leavePage } = await startOnPage();
    const loads = video.loads;
    expect(video.parentElement).toBe(page);
    expect(video.controls).toBe(true);
    let leave = leavePage;
    for (let round = 0; round < 3; round += 1) {
      await act(async () => { session.minimize(); leave(); vi.runAllTimers(); });
      expect(video.parentElement).toBe(mini);
      expect(session.expanded).toBe(false);
      expect(session.current?.id).toBe("video-1");
      await act(async () => { leave = session.mount(asElement(page), 1); session.open(clip); });
      expect(video.parentElement).toBe(page);
      expect(session.expanded).toBe(true);
    }
    expect(video.paused).toBe(false);
    expect(video.currentTime).toBe(17);
    expect(video.loads).toBe(loads);
    expect(mocks.sign).toHaveBeenCalledTimes(2);
  });
  it("keeps a playing video in the mini player when the viewer leaves the page", async () => {
    const { mini, leavePage } = await startOnPage();
    await act(async () => { leavePage(); vi.runAllTimers(); });
    expect(video.parentElement).toBe(mini);
    expect(video.paused).toBe(false);
    expect(session.current?.id).toBe("video-1");
  });
  it("releases a paused video when the viewer leaves without minimizing", async () => {
    const { leavePage } = await startOnPage();
    await act(async () => { video.pause(); });
    await act(async () => { leavePage(); vi.runAllTimers(); });
    expect(session.current).toBeNull();
    expect(video.src).toBe("");
  });
  it("stops playback and clears the video when closed", async () => {
    const { leavePage } = await startOnPage();
    await act(async () => { leavePage(); vi.runAllTimers(); });
    await act(async () => { session.close(); });
    expect(video.paused).toBe(true);
    expect(session.current).toBeNull();
    expect(session.playing).toBe(false);
  });
});
