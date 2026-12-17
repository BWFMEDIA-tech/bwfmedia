import { Link } from "@tanstack/react-router";
import { Clock, Film, Heart, Mic, Play } from "lucide-react";
import takeOffLogo from "@/assets/tunevio-no-cosign-takeoff.webp.asset.json";
import { useSignedVideoUrl } from "@/lib/video-urls";
import { formatMicDropCount, micDropAge, type MicDropItem } from "@/lib/mic-drops";

/**
 * Branded Tunevio frame laid over a Mic Drop's existing thumbnail.
 * Purely visual: the uploaded video and image are never modified.
 */
export function MicDropFrame({ item, eager = false, onPlay }: { item: MicDropItem; eager?: boolean; onPlay?: (id: string) => void }) {
  const thumb = useSignedVideoUrl(item.thumbnail_path);
  // Only videos without a poster load a muted first frame.
  const firstFrame = useSignedVideoUrl(item.thumbnail_path ? null : item.storage_path);
  return (
    <article className="micdrop-frame">
      <div className="micdrop-frame-inner">
        {thumb ? <img src={thumb} alt="" loading={eager ? "eager" : "lazy"} decoding="async" className="micdrop-frame-media" />
          : firstFrame ? <video src={`${firstFrame}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" className="micdrop-frame-media" />
          : <div className="micdrop-frame-media micdrop-frame-empty"><Film aria-hidden="true" /></div>}
        <div className="micdrop-frame-shade" aria-hidden="true" />
        <img src={takeOffLogo.url} alt="Tunevio No Co-Sign Take Off" width={96} height={96} loading="lazy" decoding="async" className="micdrop-frame-logo" />
        <Link to="/videos/$id" params={{ id: item.id }} className="micdrop-frame-link" aria-label={`Play ${item.title} by ${item.artist_name}`}
          onClick={e => {
            // Plain taps play in place; new-tab clicks keep the normal video page link.
            if (!onPlay || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onPlay(item.id);
          }}>
          <span className="micdrop-play" aria-hidden="true"><Play /></span>
        </Link>
        <div className="micdrop-frame-info">
          <span className="micdrop-frame-mic" aria-hidden="true"><Mic /></span>
          <div className="min-w-0">
            {item.artist_public_id
              ? <Link to="/artist/$id" params={{ id: item.artist_public_id }} className="micdrop-frame-artist">{item.artist_name}</Link>
              : <span className="micdrop-frame-artist">{item.artist_name}</span>}
            <p className="micdrop-frame-title">{item.title}</p>
            <p className="micdrop-frame-stats">
              <span><Heart aria-hidden="true" /><span className="sr-only">Likes: </span>{formatMicDropCount(item.likes)}</span>
              <span><Clock aria-hidden="true" /><time dateTime={item.created_at}>{micDropAge(item.created_at)}</time></span>
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

export function MicDropFrameSkeleton() {
  return <div className="micdrop-frame micdrop-frame-loading" aria-hidden="true"><div className="micdrop-frame-inner" /></div>;
}
