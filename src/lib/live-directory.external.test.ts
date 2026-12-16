import { describe, expect, it } from "vitest";
import { externalBroadcastRows, externalBroadcastIsCurrent } from "./live-directory";
const now = Date.parse("2026-11-05T17:00:00Z");
const base = { id: "b1", host_id: "h", stream_title: "Live", stream_status: "live", description: null, viewer_count: 0, playback_source: { kind: "external", url: "https://youtube.com/x" } };
describe("link broadcasts in live directory", () => {
  it("expires cached link declarations even without a successful refresh", () => {
    const started = "2026-11-05T14:00:00Z";
    expect(externalBroadcastIsCurrent(started, now - 1)).toBe(true);
    expect(externalBroadcastIsCurrent(started, now)).toBe(false);
  });
  it("lists a live link broadcast started recently", () => {
    expect(externalBroadcastRows([{ ...base, started_at: "2026-11-05T16:00:00Z" }], now)).toHaveLength(1);
  });
  it("hides one started more than 3 hours ago", () => {
    expect(externalBroadcastRows([{ ...base, started_at: "2026-11-05T13:59:59Z" }], now)).toHaveLength(0);
  });
  it("hides at the exact three-hour expiration", () => {
    expect(externalBroadcastRows([{ ...base, started_at: "2026-11-05T14:00:00Z" }], now)).toHaveLength(0);
  });
  it("retains a link just before expiration", () => {
    expect(externalBroadcastRows([{ ...base, started_at: "2026-11-05T14:00:00.001Z" }], now)).toHaveLength(1);
  });
  it("rejects missing or future start times", () => {
    expect(externalBroadcastRows([{ ...base, started_at: null }, { ...base, started_at: "2026-11-05T18:00:00Z" }], now)).toHaveLength(0);
  });
  it("hides stopped broadcasts", () => {
    expect(externalBroadcastRows([{ ...base, stream_status: "ended", started_at: "2026-11-05T16:00:00Z" }], now)).toHaveLength(0);
  });
});
