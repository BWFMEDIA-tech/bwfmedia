import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Heart, LoaderCircle, MessageCircle, Share2, X } from "lucide-react";
import takeOffLogo from "@/assets/tunevio-no-cosign-takeoff.webp.asset.json";
import { VideoComments } from "@/components/site/VideoComments";
import { appShareUrl } from "@/lib/app-host";
import { useAuth } from "@/lib/auth-context";
import { formatMicDropCount, type MicDropItem } from "@/lib/mic-drops";
import { getVideoEngagement, setVideoReaction } from "@/lib/video-engagement.functions";
import { useVideoSession } from "@/lib/video-session";

/** Hosts the shared video element while the viewer is open, then releases it so nothing keeps playing. */
function ReelVideo({ item }: { item: MicDropItem }) {
  const { open, mount, close, retry, video, loading, error, current } = useVideoSession();
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    open({ id: item.id, title: item.title, storagePath: item.storage_path, thumbnailPath: item.thumbnail_path });
  }, [open, item.id, item.title, item.storage_path, item.thumbnail_path]);
  useEffect(() => {
    if (!host.current) return;
    const release = mount(host.current, 1);
    const element = video();
    element.loop = true;
    return () => { element.loop = false; release(); close(); };
  }, [mount, close, video]);

  const active = current?.id === item.id;
  useEffect(() => {
    if (!active || loading || error) return;
    const element = video();
    // Browsers that refuse to start with sound leave the video's own play button showing.
    if (element.getAttribute("src")) void element.play().catch(() => undefined);
  }, [active, loading, error, video]);

  return <>
    <div ref={host} className="h-full w-full" />
    {active && loading && <div role="status" className="micdrop-reel-state"><LoaderCircle className="animate-spin" aria-hidden="true" /> Loading video…</div>}
    {active && error && <div role="alert" className="micdrop-reel-state micdrop-reel-error"><span>{error}</span><button type="button" className="micdrop-cta" onClick={retry}>Try again</button></div>}
  </>;
}

/**
 * Reels-style viewer for one Mic Drop, opened over the gallery.
 * Like, comment and share sit beside the video; comments stay closed until the comment button is pressed.
 */
export function MicDropReel({ item, onClose, onLiked }: { item: MicDropItem; onClose: () => void; onLiked?: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fetchStats = useServerFn(getVideoEngagement), react = useServerFn(setVideoReaction);
  const [comments, setComments] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const stats = useQuery({
    queryKey: ["video-engagement", item.id, "player", user?.id],
    enabled: !!user,
    queryFn: () => fetchStats({ data: { videoId: item.id, sort: "top", offset: 0, parentId: null } }),
  });
  const liked = stats.data?.reaction === "like";
  const likes = stats.data?.likes ?? item.likes;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  async function like() {
    if (busy || !stats.data) return;
    setBusy(true);
    try {
      await react({ data: { videoId: item.id, reaction: liked ? null : "like" } });
      await qc.invalidateQueries({ queryKey: ["video-engagement", item.id] });
      onLiked?.();
    } catch {
      setNotice("Could not save your like. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    const url = appShareUrl(`/videos/${encodeURIComponent(item.id)}`);
    try {
      if (navigator.share) await navigator.share({ title: `${item.title} by ${item.artist_name}`, url });
      else { await navigator.clipboard.writeText(url); setNotice("Link copied"); }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setNotice("Could not share this link. Please try again.");
    }
  }

  return (
    <Dialog.Root open onOpenChange={next => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="micdrop-reel-backdrop" />
        <Dialog.Content
          className="micdrop-reel tunevio-always-dark"
          aria-describedby={undefined}
          data-comments={comments ? "open" : undefined}
          onEscapeKeyDown={e => { if (comments) { e.preventDefault(); setComments(false); } }}
        >
          <Dialog.Title className="sr-only">{item.title} by {item.artist_name}</Dialog.Title>
          <div className="micdrop-reel-stage">
            <div className="micdrop-reel-video">
              <ReelVideo key={item.id} item={item} />
              <div className="micdrop-reel-head">
                <img src={takeOffLogo.url} alt="" width={44} height={44} decoding="async" />
                <div className="min-w-0">
                  {item.artist_public_id
                    ? <Link to="/artist/$id" params={{ id: item.artist_public_id }} className="micdrop-reel-artist">{item.artist_name}</Link>
                    : <span className="micdrop-reel-artist">{item.artist_name}</span>}
                  <p className="micdrop-reel-title">{item.title}</p>
                </div>
              </div>
            </div>
            <div className="micdrop-reel-actions">
              {user
                ? <button type="button" className="micdrop-reel-action" aria-label="Like" aria-pressed={liked} disabled={busy || !stats.data} onClick={() => void like()}>
                    <span><Heart aria-hidden="true" fill={liked ? "currentColor" : "none"} /></span>{formatMicDropCount(likes)}
                  </button>
                : <Link to="/login" className="micdrop-reel-action" aria-label="Sign in to like">
                    <span><Heart aria-hidden="true" /></span>{formatMicDropCount(likes)}
                  </Link>}
              <button type="button" className="micdrop-reel-action" aria-label="Comments" aria-expanded={comments} onClick={() => setComments(open => !open)}>
                <span><MessageCircle aria-hidden="true" /></span>{stats.data ? formatMicDropCount(stats.data.total) : "Comment"}
              </button>
              <button type="button" className="micdrop-reel-action" aria-label="Share" onClick={() => void share()}>
                <span><Share2 aria-hidden="true" /></span>Share
              </button>
            </div>
          </div>
          {comments && (
            <aside className="micdrop-reel-sheet bg-card text-card-foreground" aria-label="Comments">
              <button type="button" className="micdrop-reel-sheet-close" aria-label="Close comments" onClick={() => setComments(false)}><X aria-hidden="true" /></button>
              <div className="micdrop-reel-sheet-body">
                {user ? <VideoComments videoId={item.id} /> : (
                  <div className="micdrop-reel-signin">
                    <h2>Comments</h2>
                    <p>Sign in to read and write comments.</p>
                    <Link to="/login" className="micdrop-cta">Sign in</Link>
                  </div>
                )}
              </div>
            </aside>
          )}
          <Dialog.Close className="micdrop-reel-close" aria-label="Close video"><X aria-hidden="true" /></Dialog.Close>
          <p role="status" className="micdrop-reel-notice" data-show={notice ? "" : undefined}>{notice}</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
