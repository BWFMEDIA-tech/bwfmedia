import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MusicVideoPlayer } from "./MusicVideoPlayer";

const mocks = vi.hoisted(() => ({
  player: { isPlaying: false, pause: vi.fn(), play: vi.fn(), queue: ["saved-song"], track: { id: "saved-song" }, progress: 42 },
  sign: vi.fn(async (path: string | null) => path ? `https://media.example.test/${path}` : null),
}));
vi.mock("@/lib/player-context", () => ({ usePlayer: () => mocks.player }));
vi.mock("@/lib/video-urls", () => ({ signVideoPath: mocks.sign }));

let renderer: ReactTestRenderer | undefined;
const video = { pause: vi.fn(), currentTime: 17 };
const props = { storagePath: "artist/video.mp4", thumbnailPath: null, title: "Uploaded video" };
async function mount() {
  await act(async () => {
    renderer = create(createElement(MusicVideoPlayer, props), { createNodeMock: element => element.type === "video" ? video : null });
  });
  if (!renderer) throw new Error("Video player did not mount");
  return renderer;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  mocks.player.isPlaying = false;
  mocks.player.pause.mockClear();
  mocks.player.play.mockClear();
  video.pause.mockClear();
  mocks.sign.mockReset().mockImplementation(async path => path ? `https://media.example.test/${path}` : null);
});
afterEach(async () => { await act(async () => renderer?.unmount()); renderer = undefined; vi.unstubAllGlobals(); });

describe("dedicated video playback", () => {
  it("pauses music without replacing its song, queue or progress when video starts", async () => {
    const view = await mount();
    await act(async () => view.root.findByType("video").props.onPlay());
    expect(mocks.player.pause).toHaveBeenCalledOnce();
    expect(mocks.player.play).not.toHaveBeenCalled();
    expect(mocks.player.track.id).toBe("saved-song");
    expect(mocks.player.queue).toEqual(["saved-song"]);
    expect(mocks.player.progress).toBe(42);
  });
  it("pauses the dedicated video at its current position when music resumes", async () => {
    const view = await mount();
    expect(video.pause).not.toHaveBeenCalled();
    mocks.player.isPlaying = true;
    await act(async () => view.update(createElement(MusicVideoPlayer, props)));
    expect(video.pause).toHaveBeenCalledOnce();
    expect(video.currentTime).toBe(17);
  });
  it("uses the existing media signer rather than the raw upload path", async () => {
    const view = await mount();
    expect(mocks.sign).toHaveBeenCalledWith("artist/video.mp4");
    expect(view.root.findByType("video").props.src).toBe("https://media.example.test/artist/video.mp4");
  });
});