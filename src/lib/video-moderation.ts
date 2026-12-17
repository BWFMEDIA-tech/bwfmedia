/** Music-video submission rules shared by the upload form, the review queue and tests. */
export const VIDEO_TYPES = [
  { key: "official_music_video", label: "Official music video" },
  { key: "lyric_video", label: "Lyric video" },
  { key: "visualizer", label: "Song visualizer" },
  { key: "live_performance", label: "Live music performance" },
  { key: "performance_video", label: "Music performance video" },
  { key: "promo_teaser", label: "Music promo or teaser" },
  { key: "studio_session", label: "Studio recording session" },
  { key: "behind_the_scenes", label: "Behind-the-scenes music content" },
  { key: "mic_drop", label: "Mic Drop freestyle" },
] as const;
export type VideoTypeKey = (typeof VIDEO_TYPES)[number]["key"];

export const PROHIBITED_CONTENT = [
  "Vlogs and personal diaries", "Comedy skits and pranks", "Gaming clips", "Political or news commentary",
  "Reaction videos", "TV, film or other third-party clips",
];

export const RIGHTS_STATEMENT =
  "I confirm that I own or have obtained the necessary exclusive rights and licenses to the music, video footage, artwork, and audio contained in this submission.";

export const MIN_PROJECT_NOTES = 20;

export type ReviewStatus = "pending_review" | "approved" | "rejected" | "needs_revision" | "removed";
export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  pending_review: "Under review",
  approved: "Live",
  rejected: "Rejected",
  needs_revision: "Needs changes",
  removed: "Removed",
};

export function videoTypeLabel(key: string | null | undefined) {
  return VIDEO_TYPES.find(t => t.key === key)?.label ?? null;
}

export type SubmissionInput = {
  videoType: string | null; trackId: string | null; projectNotes: string | null; rightsConfirmed: boolean;
};

/** Returns the first reason a submission can't be sent, or null when it is complete. */
export function submissionProblem(s: SubmissionInput): string | null {
  if (!videoTypeLabel(s.videoType)) return "Choose what kind of music video this is.";
  if (!s.trackId && (s.projectNotes ?? "").trim().length < MIN_PROJECT_NOTES)
    return `Link one of your Tunevio songs, or describe the music project in at least ${MIN_PROJECT_NOTES} characters.`;
  if (!s.rightsConfirmed) return "Confirm that you own the rights to this video.";
  return null;
}

const NON_MUSIC = ["vlog", "prank", "skit", "gameplay", "gaming", "fortnite", "minecraft", "let's play", "reaction", "reacts", "politic", "election", "breaking news", "podcast", "unboxing", "crypto", "giveaway", "diary", "storytime", "movie clip", "full movie", "episode"];
const COPYRIGHT = ["reupload", "re-upload", "not mine", "no copyright", "all rights to", "credit to owner", "i do not own", "i don't own"];

export type ScreeningRow = {
  title: string; description: string | null; video_type: string | null; track_id: string | null;
  project_notes: string | null; rights_confirmed_at: string | null; category?: string | null;
};
export type ScreeningFlag = { code: string; label: string; level: "ok" | "warn" };

/** Automated checks shown to reviewers. Never approves or rejects on its own. */
export function screenVideo(row: ScreeningRow): ScreeningFlag[] {
  const flags: ScreeningFlag[] = [];
  const text = `${row.title} ${row.description ?? ""} ${row.project_notes ?? ""}`.toLowerCase();
  if (row.track_id) flags.push({ code: "song_linked", label: "Song linked", level: "ok" });
  else if ((row.project_notes ?? "").trim().length >= MIN_PROJECT_NOTES) flags.push({ code: "project_exception", label: "No song yet, project review requested", level: "warn" });
  else flags.push({ code: "no_song", label: "No song linked", level: "warn" });
  if (!videoTypeLabel(row.video_type)) flags.push({ code: "no_type", label: "No music category chosen", level: "warn" });
  if (!row.rights_confirmed_at) flags.push({ code: "no_rights", label: "Rights not confirmed", level: "warn" });
  if (row.category === "sponsored") flags.push({ code: "sponsored", label: "Marked as sponsored", level: "warn" });
  for (const word of NON_MUSIC) if (text.includes(word)) flags.push({ code: `keyword:${word}`, label: `Mentions "${word}"`, level: "warn" });
  for (const word of COPYRIGHT) if (text.includes(word)) flags.push({ code: `copyright:${word}`, label: `Copyright wording: "${word}"`, level: "warn" });
  return flags;
}

export type ReviewAction = "approve" | "reject" | "request_changes" | "remove";

/** What each reviewer decision does to a video. Only approval makes it public. */
export function reviewOutcome(action: ReviewAction): { review_status: ReviewStatus; is_published: boolean; needsReason: boolean } {
  switch (action) {
    case "approve": return { review_status: "approved", is_published: true, needsReason: false };
    case "reject": return { review_status: "rejected", is_published: false, needsReason: true };
    case "request_changes": return { review_status: "needs_revision", is_published: false, needsReason: true };
    case "remove": return { review_status: "removed", is_published: false, needsReason: true };
  }
}
