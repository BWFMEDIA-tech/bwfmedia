import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, X, Film, PencilLine, EyeOff, Mic, Music2, ShieldAlert, ShieldCheck, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlayer } from "@/lib/player-context";
import { listVideoModerationQueue, reviewVideo, setMicDropVideo } from "@/lib/video-moderation.functions";
import { isMicDropVideo } from "@/lib/mic-drops";
import { REVIEW_STATUS_LABELS, videoTypeLabel, type ReviewAction, type ReviewStatus } from "@/lib/video-moderation";
import { useSignedVideoUrl } from "@/lib/video-urls";
import { EmptyState } from "./AdminShell";

const FILTERS: { key: ReviewStatus | "all"; label: string }[] = [
  { key: "pending_review", label: "Pending Review" },
  { key: "needs_revision", label: "Needs Revision" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "removed", label: "Removed" },
  { key: "all", label: "All" },
];
const STATUS_STYLES: Record<ReviewStatus, string> = {
  pending_review: "bg-amber-500/15 text-amber-300",
  approved: "bg-emerald-500/15 text-emerald-300",
  rejected: "bg-red-500/15 text-red-300",
  needs_revision: "bg-cyan-500/15 text-cyan-300",
  removed: "bg-white/10 text-white/60",
};
const REASON_PROMPTS: Record<Exclude<ReviewAction, "approve">, string> = {
  reject: "Why is this video rejected?",
  request_changes: "What does the artist need to change?",
  remove: "Why is this video being removed?",
};

export function VideoModerationQueue() {
  const qc = useQueryClient();
  const fetchQueue = useServerFn(listVideoModerationQueue);
  const [filter, setFilter] = useState<ReviewStatus | "all">("pending_review");
  const queue = useQuery({
    queryKey: ["admin-video-queue", filter],
    queryFn: () => fetchQueue({ data: filter === "all" ? {} : { status: filter } }),
  });
  const counts = queue.data?.counts;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${filter === f.key ? "bg-blue-600 text-white" : "border border-white/10 text-white/50 hover:bg-white/5"}`}>
            {f.label}{f.key !== "all" && counts ? ` (${counts[f.key] ?? 0})` : ""}
          </button>
        ))}
      </div>
      {queue.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-white/5" />}
      {queue.isError && <p className="text-sm text-red-300">The video queue could not load. <button className="underline" onClick={() => queue.refetch()}>Retry</button></p>}
      {queue.data && queue.data.videos.length === 0 && <EmptyState icon={Film} title="Nothing here" hint="No videos match this filter." />}
      <div className="space-y-4">
        {(queue.data?.videos ?? []).map(v => <VideoCard key={v.id} video={v} onChanged={() => qc.invalidateQueries({ queryKey: ["admin-video-queue"] })} />)}
      </div>
    </div>
  );
}

function VideoCard({ video, onChanged }: { video: any; onChanged: () => void }) {
  const review = useServerFn(reviewVideo);
  const markMicDrop = useServerFn(setMicDropVideo);
  const micDrop = isMicDropVideo(video);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<Exclude<ReviewAction, "approve"> | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const src = useSignedVideoUrl(open ? video.storage_path : null);
  const thumb = useSignedVideoUrl(video.thumbnail_path);
  const status = video.review_status as ReviewStatus;

  async function run(action: ReviewAction) {
    if (busy) return;
    setBusy(true);
    try {
      await review({ data: action === "approve" ? { id: video.id, action } : { id: video.id, action, reason: reason.trim() } });
      toast.success(action === "approve" ? "Video approved and published" : "Decision saved and artist notified");
      setPending(null); setReason(""); onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work. Please try again.");
    } finally { setBusy(false); }
  }

  async function toggleMicDrop() {
    if (busy) return;
    setBusy(true);
    try {
      await markMicDrop({ data: { id: video.id, micDrop: !micDrop } });
      toast.success(micDrop ? "Removed from the Mic Drop Gallery" : status === "approved" ? "Added to the Mic Drop Gallery" : "Marked as a Mic Drop. It appears in the gallery once approved.");
      onChanged();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0d0d18] p-4">
      <div className="grid gap-4 md:grid-cols-[320px_1fr]">
        <div>
          {open && src ? <VideoReviewPreview src={src} title={video.title} />
            : <div className="aspect-video overflow-hidden rounded-xl bg-black"><button onClick={() => setOpen(true)} aria-label={`Preview ${video.title}`} className="relative grid h-full w-full place-items-center">
                {thumb ? <img src={thumb} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <Film className="h-8 w-8 text-white/30" />}
                <span className="relative rounded-full bg-black/70 px-3 py-1.5 text-xs font-bold">{open ? "Loading…" : "Preview video"}</span>
              </button></div>}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-words text-base font-bold">{video.title}</h3>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLES[status]}`}>{REVIEW_STATUS_LABELS[status]}</span>
          </div>
          <div className="mt-1 text-xs text-white/50">
            <Link to="/artist/$id" params={{ id: video.artist_public_id ?? video.user_id }} className="font-semibold text-white/80 hover:underline">{video.artist_name}</Link>
            {" · "}Submitted {new Date(video.created_at).toLocaleDateString()}
            {" · "}{videoTypeLabel(video.video_type) ?? "No category"}{video.genre ? ` · ${video.genre}` : ""}
          </div>
          <div className="mt-3 flex items-start gap-2 text-sm">
            <Music2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
            {video.track_title ? <span>Linked song: <b>{video.track_title}</b></span>
              : video.project_notes ? <span className="break-words text-white/70">Project notes: {video.project_notes}</span>
              : <span className="text-white/50">No song or project linked</span>}
          </div>
          {video.description && <p className="mt-2 line-clamp-3 break-words text-xs text-white/50">{video.description}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {video.flags.map((f: any) => (
              <span key={f.code} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${f.level === "ok" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                {f.level === "ok" ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}{f.label}
              </span>
            ))}
          </div>
          {video.rejection_reason && <p className="mt-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70">Note to artist: {video.rejection_reason}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {status !== "approved" && <button disabled={busy} onClick={() => run("approve")} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"><Check className="h-3.5 w-3.5" />Approve</button>}
            {status !== "rejected" && status !== "approved" && <button disabled={busy} onClick={() => setPending("reject")} className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 px-3 py-1.5 text-xs font-bold text-red-300 disabled:opacity-50"><X className="h-3.5 w-3.5" />Reject</button>}
            {status === "pending_review" && <button disabled={busy} onClick={() => setPending("request_changes")} className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/40 px-3 py-1.5 text-xs font-bold text-cyan-300 disabled:opacity-50"><PencilLine className="h-3.5 w-3.5" />Request changes</button>}
            <button disabled={busy} onClick={toggleMicDrop} className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/40 px-3 py-1.5 text-xs font-bold text-blue-200 disabled:opacity-50"><Mic className="h-3.5 w-3.5" />{micDrop ? "Remove from Mic Drop Gallery" : "Add to Mic Drop Gallery"}</button>
            {status === "approved" && <button disabled={busy} onClick={() => setPending("remove")} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-bold text-white/70 disabled:opacity-50"><EyeOff className="h-3.5 w-3.5" />Unpublish</button>}
          </div>
          {pending && (
            <div className="mt-3 space-y-2">
              <label className="block text-xs font-bold text-white/70" htmlFor={`reason-${video.id}`}>{REASON_PROMPTS[pending]}</label>
              <textarea id={`reason-${video.id}`} value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={1000}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-base outline-none focus:border-cyan-500/50 sm:text-sm" />
              <div className="flex gap-2">
                <button disabled={busy || !reason.trim()} onClick={() => run(pending)} className="rounded-full bg-blue-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Send to artist"}</button>
                <button disabled={busy} onClick={() => { setPending(null); setReason(""); }} className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-bold text-white/60">Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function VideoReviewPreview({ src, title }: { src: string; title: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const player = usePlayer();
  const [error, setError] = useState("");

  async function playWithSound() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    video.volume = 1;
    setError("");
    try {
      // Call directly from the click, not after signing/loading, to unlock browser audio.
      await video.play();
    } catch {
      setError("Playback could not start. Try Play with sound again.");
    }
  }

  function pauseOtherAudio() {
    player.pause();
    document.querySelectorAll<HTMLVideoElement>("video[data-moderation-preview]").forEach(video => {
      if (video !== videoRef.current) video.pause();
    });
  }

  return <div className="space-y-2">
    <div className="aspect-video overflow-hidden rounded-lg bg-background">
      <video ref={videoRef} src={src} controls playsInline preload="metadata"
        aria-label={`Review ${title}`} data-moderation-preview=""
        className="h-full w-full object-contain" onPlay={pauseOtherAudio}
        onError={() => setError("This video could not load. Close the preview and try again.")} />
    </div>
    <Button size="sm" onClick={playWithSound}><Volume2 />Play with sound</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}
