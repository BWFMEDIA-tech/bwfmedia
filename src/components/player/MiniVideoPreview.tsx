import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { usePlayer } from '@/lib/player-context';
import { mirrorVideoPreview } from '@/lib/video-preview';

export function MiniVideoPreview({ poster }: { poster: string | null | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLSpanElement>(null);
  const [hasFrame, setHasFrame] = useState(false);
  const { getVideoElement, mountVideo } = usePlayer();
  useEffect(() => {
    if (!container.current) return;
    return mountVideo(container.current, 0);
  }, [mountVideo]);
  useEffect(() => {
    if (!canvas.current) return;
    return mirrorVideoPreview(getVideoElement, canvas.current, () => setHasFrame(true));
  }, [getVideoElement]);
  return <span className="relative block h-full w-full">
    {poster ? <img src={poster} alt="" className="h-full w-full object-contain" /> : <span className="grid h-full place-items-center"><Film className="text-muted-foreground" /></span>}
    <canvas ref={canvas} width={192} height={108} aria-label="Now playing video preview" className={`absolute inset-0 h-full w-full object-contain ${hasFrame ? '' : 'invisible'}`} />
    <span ref={container} className="absolute inset-0 [&:has(video)]:z-10" />
  </span>;
}