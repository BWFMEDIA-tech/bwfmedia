import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Bookmark, MessageCircle, ThumbsDown, ThumbsUp } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth-context';
import { getVideoEngagement, setVideoReaction, setVideoSaved } from '@/lib/video-engagement.functions';
import { VideoComments } from '@/components/site/VideoComments';
import { Button } from '@/components/ui/button';

export function VideoPlayerEngagement({ videoId }: { videoId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const fetch = useServerFn(getVideoEngagement), react = useServerFn(setVideoReaction), save = useServerFn(setVideoSaved);
  const [busy, setBusy] = useState(false), [comments, setComments] = useState(false);
  const stats = useQuery({ queryKey: ['video-engagement', videoId, 'player', user?.id], enabled: !!user, queryFn: () => fetch({ data: { videoId, sort: 'top', offset: 0, parentId: null } }) });
  const action = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try { await work(); await qc.invalidateQueries({ queryKey: ['video-engagement', videoId] }); await qc.invalidateQueries({ queryKey: ['saved-videos'] }); }
    catch { toast.error('Could not save this action. Please try again.'); }
    finally { setBusy(false); }
  };
  return <section className="mt-5">
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="ghost" aria-label="Like video" aria-pressed={stats.data?.reaction === 'like'} disabled={busy || !stats.data} onClick={() => void action(() => react({ data: { videoId, reaction: stats.data?.reaction === 'like' ? null : 'like' } }))}><ThumbsUp />{stats.data?.likes ?? 0}</Button>
      <Button variant="ghost" aria-label="Dislike video" aria-pressed={stats.data?.reaction === 'dislike'} disabled={busy || !stats.data} onClick={() => void action(() => react({ data: { videoId, reaction: stats.data?.reaction === 'dislike' ? null : 'dislike' } }))}><ThumbsDown />{stats.data?.dislikes ?? 0}</Button>
      <Button variant="ghost" aria-label="Save video" aria-pressed={stats.data?.saved ?? false} disabled={busy || !stats.data} onClick={() => void action(() => save({ data: { videoId, saved: !stats.data?.saved } }))}><Bookmark fill={stats.data?.saved ? 'currentColor' : 'none'} />{stats.data?.saved ? 'Saved' : 'Save'}</Button>
      <Button variant="ghost" aria-expanded={comments} onClick={() => setComments(v => !v)}><MessageCircle />Comments</Button>
    </div>
    {stats.error && <p role="alert" className="text-sm text-destructive">Video actions could not load.</p>}
    {comments && <VideoComments videoId={videoId} />}
  </section>;
}
