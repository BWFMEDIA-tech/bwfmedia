import { createElement } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VideoReviewPreview } from "./VideoModerationQueue";
import { Button } from "@/components/ui/button";

const mocks = vi.hoisted(() => ({ pauseMusic: vi.fn() }));
vi.mock("@/lib/player-context", () => ({ usePlayer: () => ({ pause: mocks.pauseMusic }) }));
vi.mock("@/lib/video-moderation.functions", () => ({ listVideoModerationQueue: vi.fn(), reviewVideo: vi.fn() }));
vi.mock("@/lib/video-urls", () => ({ useSignedVideoUrl: vi.fn() }));
vi.mock("./AdminShell", () => ({ EmptyState: () => null }));

let renderer: ReactTestRenderer | undefined;
const media = { muted: true, volume: 0, currentTime: 23, play: vi.fn(async () => {}), pause: vi.fn() };
const otherPreview = { pause: vi.fn() };
async function mount() {
  await act(async () => {
    renderer = create(createElement(VideoReviewPreview, { src: "https://media.example.test/review.mp4", title: "Music video" }), {
      createNodeMock: node => node.type === "video" ? media : null,
    });
  });
  if (!renderer) throw new Error("Preview did not mount");
  return renderer;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("document", { querySelectorAll: vi.fn(() => [media, otherPreview]) });
  media.muted = true;
  media.volume = 0;
  media.currentTime = 23;
  media.play.mockReset().mockResolvedValue(undefined);
  media.pause.mockClear();
  otherPreview.pause.mockClear();
  mocks.pauseMusic.mockClear();
});
afterEach(async () => { await act(async () => renderer?.unmount()); renderer = undefined; vi.unstubAllGlobals(); });

describe("video moderation sound", () => {
  it("unmutes and restores audible volume directly on reviewer playback without restarting", async () => {
    const view = await mount();
    expect(media.play).not.toHaveBeenCalled();
    await act(async () => {
      const playback = view.root.findByType(Button).props.onClick();
      expect(media.play).toHaveBeenCalledOnce();
      expect(media.muted).toBe(false);
      expect(media.volume).toBe(1);
      await playback;
    });
    expect(media.currentTime).toBe(23);
  });

  it("pauses music and other review videos without pausing the active preview", async () => {
    const view = await mount();
    await act(async () => view.root.findByType("video").props.onPlay());
    expect(mocks.pauseMusic).toHaveBeenCalledOnce();
    expect(otherPreview.pause).toHaveBeenCalledOnce();
    expect(media.pause).not.toHaveBeenCalled();
  });

  it("allows another user-initiated attempt after the browser rejects playback", async () => {
    media.play.mockRejectedValueOnce(new Error("NotAllowedError"));
    const view = await mount();
    await act(async () => view.root.findByType(Button).props.onClick());
    await act(async () => view.root.findByType(Button).props.onClick());
    expect(media.play).toHaveBeenCalledTimes(2);
    expect(media.muted).toBe(false);
    expect(media.volume).toBe(1);
  });
});