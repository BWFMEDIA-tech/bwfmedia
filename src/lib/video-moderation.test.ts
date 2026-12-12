import { describe, expect, it } from "vitest";
import { reviewOutcome, screenVideo, submissionProblem } from "./video-moderation";

const complete = { videoType: "lyric_video", trackId: "t1", projectNotes: null, rightsConfirmed: true };

describe("music video submission rules", () => {
  it("accepts a music category with a linked song and rights confirmed", () => {
    expect(submissionProblem(complete)).toBeNull();
  });
  it("requires an approved music category", () => {
    expect(submissionProblem({ ...complete, videoType: "vlog" })).toMatch(/kind of music video/);
    expect(submissionProblem({ ...complete, videoType: null })).not.toBeNull();
  });
  it("requires a linked song unless a music project is described", () => {
    expect(submissionProblem({ ...complete, trackId: null })).toMatch(/Link one of your Tunevio songs/);
    expect(submissionProblem({ ...complete, trackId: null, projectNotes: "too short" })).not.toBeNull();
    expect(submissionProblem({ ...complete, trackId: null, projectNotes: "Lead single from my upcoming EP, out in March." })).toBeNull();
  });
  it("requires the copyright confirmation", () => {
    expect(submissionProblem({ ...complete, rightsConfirmed: false })).toMatch(/rights/);
  });
});

describe("reviewer decisions", () => {
  it("only approval publishes a video", () => {
    expect(reviewOutcome("approve")).toMatchObject({ review_status: "approved", is_published: true });
    for (const action of ["reject", "request_changes", "remove"] as const) expect(reviewOutcome(action).is_published).toBe(false);
  });
  it("needs a reason for everything except approval", () => {
    expect(reviewOutcome("approve").needsReason).toBe(false);
    expect(reviewOutcome("reject").needsReason).toBe(true);
    expect(reviewOutcome("request_changes")).toMatchObject({ review_status: "needs_revision", needsReason: true });
    expect(reviewOutcome("remove")).toMatchObject({ review_status: "removed", needsReason: true });
  });
});

describe("automated screening", () => {
  const row = { title: "Midnight Drive (Official Video)", description: null, video_type: "official_music_video", track_id: "t1", project_notes: null, rights_confirmed_at: "2026-12-12T00:00:00Z" };
  it("passes a linked music video with no warnings", () => {
    expect(screenVideo(row).filter(f => f.level === "warn")).toEqual([]);
  });
  it("flags non-music wording, missing song and missing rights", () => {
    const codes = screenVideo({ ...row, title: "My daily vlog + Fortnite gameplay", track_id: null, rights_confirmed_at: null }).map(f => f.code);
    expect(codes).toEqual(expect.arrayContaining(["no_song", "no_rights", "keyword:vlog", "keyword:fortnite", "keyword:gameplay"]));
  });
  it("flags copyright red flags", () => {
    expect(screenVideo({ ...row, description: "I do not own this song" }).map(f => f.code)).toContain("copyright:i do not own");
  });
});
