import { describe, expect, it } from "vitest";
import { artistLivePreview, escapeCardText, livePreviewImage } from "./preview";
import type { DirectoryRow } from "../live-directory";
const row: DirectoryRow = { id: "session", host_id: "artist", title: "Real broadcast", status: "live", kind: "stream", room_name: "room", category: null, description: null, thumbnail_url: null, viewer_count: 7, started_at: "2026-12-07T15:00:00Z", mode: null };
describe("live link previews", () => {
  it("uses only this artist's confirmed live session", () => {
    expect(artistLivePreview([row], "artist")).toEqual({ id: "session", title: "Real broadcast", viewers: 7, startedAt: row.started_at });
    expect(artistLivePreview([row], "other")).toBeNull();
    expect(artistLivePreview([{ ...row, status: "ended" }], "artist")).toBeNull();
  });
  it("uses a production, session-versioned image and never labels an offline artist live", () => {
    expect(livePreviewImage("artist", { id: "session", startedAt: row.started_at })).toBe("https://tunevio.com/api/public/live-card/artist?v=session%3A2026-12-07T15%3A00%3A00Z");
    expect(livePreviewImage("artist", null)).toBeNull();
  });
  it("escapes artist-controlled text instead of injecting SVG markup", () => {
    expect(escapeCardText('<script x="a">&')).toBe("&lt;script x=&quot;a&quot;&gt;&amp;");
  });
});