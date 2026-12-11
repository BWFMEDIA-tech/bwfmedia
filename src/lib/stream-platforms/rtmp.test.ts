import { describe, expect, it } from "vitest";
import { STREAM_PLATFORMS } from "./registry";
import { buildRtmpTarget, normalizeRtmpUrl, safeDestinationError, statusFromEgress } from "./rtmp";

const urls = {
  kick: "rtmps://fa723fc1b171.global-contribute.live-video.net:443/app/",
  instagram: "rtmps://live-upload.instagram.com:443/rtmp/",
  x: "rtmps://use1.pscp.tv:443/x/",
} as const;

describe("manual multistream destinations", () => {
  it("registers Instagram Live, Kick and X as broadcast-capable manual RTMP destinations", () => {
    for (const key of ["instagram", "kick", "x"] as const) {
      const platform = STREAM_PLATFORMS.find((candidate) => candidate.key === key);
      expect(platform?.authKind).toBe("manual");
      expect(platform?.supportsBroadcast).toBe(true);
    }
  });

  it.each(Object.entries(urls))("accepts the provider RTMP URL for %s", (platform, url) => {
    expect(normalizeRtmpUrl(platform as keyof typeof urls, url)).toBe(url);
  });

  it("requires Instagram's secure Live Producer endpoint", () => {
    expect(() => normalizeRtmpUrl("instagram", "rtmp://live-upload.instagram.com:1935/rtmp/")).toThrow(/RTMPS/);
    expect(() => normalizeRtmpUrl("instagram", urls.x)).toThrow(/Instagram Live Producer/);
  });

  it("rejects arbitrary relay hosts and credentials embedded in the URL", () => {
    expect(() => normalizeRtmpUrl("kick", "rtmps://localhost:443/app/")).toThrow(/Kick/);
    expect(() => normalizeRtmpUrl("x", "rtmps://user:secret@ingest.pscp.tv:443/x/")).toThrow(/stream key/);
  });

  it("joins the URL and key only for the server-side target", () => {
    expect(buildRtmpTarget(urls.kick, "private-key")).toBe(`${urls.kick}private-key`);
  });

  it("maps output states independently without treating starting as live", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(statusFromEgress)).toEqual([
      "pending",
      "live",
      "pending",
      "ended",
      "failed",
      "disconnected",
      "failed",
    ]);
  });

  it("keeps provider errors useful without including credentials", () => {
    const error = safeDestinationError("instagram");
    expect(error).toContain("Instagram Live");
    expect(error).toContain("Tunevio is still live");
    expect(error).not.toContain("private-key");
  });
});
