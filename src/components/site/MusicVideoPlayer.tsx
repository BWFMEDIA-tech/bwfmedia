import { MusicDetails } from "@/components/player/MusicDetails";
/** Compatibility entry point, using the authoritative shared player. */
export function MusicVideoPlayer({ src, poster, title }: { src: string | null; poster: string | null; title: string }) {
  if (!src) return <p role="status">Video unavailable.</p>;
  return <MusicDetails nowPlaying inlineTrack={{ id: src, title, artist: "", audioUrl: "", mediaType: "video", videoUrl: src, coverUrl: poster }} onClose={() => {}} />;
}
