import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { usePlayer } from '@/lib/player-context';
import { mirrorVideoPreview } from '@/lib/video-preview';

export function MiniVideoPreview({ poster }: { poster: string | null | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hasFrame, setHasFrame] = useState(false);
  const { getVideoElement } = usePlayer();
  useEffect(() => {
    if (!canvas.current) return;
    return mirrorVideoPreview(getVideoElement, canvas.current, () => setHasFrame(true));
  }, [getVideoElement]);
  return <span className="relative block h-full w-full">
    {poster ? <img src={poster} alt="" className="h-full w-full object-contain" /> : <span className="grid h-full place-items-center"><Film className="text-muted-foreground" /></span>}
    <canvas ref={canvas} width={192} height={108} aria-label="Now playing video preview" className={`absolute inset-0 h-full w-full object-contain ${hasFrame ? '' : 'invisible'}`} />
  </span>;
}