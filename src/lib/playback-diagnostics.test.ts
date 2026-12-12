import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/playback-diagnostics.functions", () => ({ reportPlaybackIssue: vi.fn(async () => ({ ok: true })) }));
import { PlaybackTrace, mediaErrorLabel, mediaSourceLabel } from "./playback-diagnostics";

describe("playback diagnostics", () => {
  it("never includes the private access token of a song link", () => {
    const label = mediaSourceLabel("https://media.example.test/storage/v1/object/sign/artist-audio/play/song.mp3?token=secret-value");
    expect(label).toContain("media.example.test");
    expect(label).not.toContain("secret-value");
    expect(label).not.toContain("token");
  });
  it("records each step with the time since the tap", () => {
    const trace = new PlaybackTrace("song-1", "audio", 1000);
    trace.mark("tap", undefined, 1000);
    trace.mark("play-called", undefined, 1420);
    expect(trace.steps).toEqual([{ ms: 0, step: "tap" }, { ms: 420, step: "play-called" }]);
  });
  it("keeps at most 30 steps", () => {
    const trace = new PlaybackTrace("song-1", "audio");
    for (let i = 0; i < 50; i++) trace.mark("step");
    expect(trace.steps).toHaveLength(30);
  });
  it("names the reason a file failed to load", () => {
    expect(mediaErrorLabel({ code: 4, message: "" } as MediaError)).toBe("source-not-supported");
    expect(mediaErrorLabel(null)).toBe("none");
  });
});
