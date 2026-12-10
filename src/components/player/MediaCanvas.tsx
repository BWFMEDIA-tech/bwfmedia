import { useEffect, useRef } from 'react';
import { Film, Maximize, Mic2 } from 'lucide-react';
import { usePlayer, type PlayerTrack } from '@/lib/player-context';
import { useSignedVideoUrl } from '@/lib/video-urls';
import { SignedImg } from '@/components/ui/signed-img';
import { Button } from '@/components/ui/button';

export function MediaCanvas({ track }: { track: PlayerTrack }) {
  const p = usePlayer();
  const container = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const poster = useSignedVideoUrl(track.mediaType === 'video' ? track.coverUrl : null);
  const isVideo = track.mediaType === 'video';
  const current = p.track?.id === track.id;
  useEffect(() => {
    if (!isVideo || !current || !container.current) return;
    return p.mountVideo(container.current);
  }, [isVideo, current, p.mountVideo]);
  return <>
    <div ref={frame} className={`relative mx-auto overflow-hidden rounded-lg bg-secondary ${isVideo && p.videoMode ? 'aspect-video w-full' : 'music-detail-art aspect-square'}`}>
      {isVideo ? <>
        <div ref={container} className={`absolute inset-0 ${p.videoMode && current ? '' : 'invisible'}`} />
        {(!p.videoMode || !current) && (poster ? <img src={poster} alt={`${track.title} artwork`} className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center"><Film className="size-16 text-muted-foreground" /></div>)}
        {p.videoMode && <Button variant="secondary" size="icon" aria-label="Full screen video" className="absolute right-3 top-3 bg-background/80" onClick={() => {
          void frame.current?.requestFullscreen().catch(() => {
            const video = container.current?.querySelector('video') as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
            video?.webkitEnterFullscreen?.();
          });
        }}><Maximize /></Button>}
      </> : track.coverUrl ? <SignedImg src={track.coverUrl} alt={`${track.title} artwork`} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><Mic2 className="size-16 text-muted-foreground" /></div>}
    </div>
    {isVideo && <div className="mt-4 flex justify-center"><Button variant="secondary" className="rounded-full" onClick={() => p.setVideoMode(!p.videoMode)}>{p.videoMode ? 'Switch to audio' : 'Switch to video'}</Button></div>}
    {current && p.playbackError && <p role="alert" className="mt-3 text-center text-sm text-destructive">{p.playbackError}</p>}
  </>;
}
