import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { onlyPublicVideos } from './video-visibility';

export const SITEMAP_BASE_URL = 'https://tunevio.lovable.app';

/** Read every public video, never private catalog rows or a partial result. */
export async function readSitemapVideos(db: Pick<SupabaseClient<Database>, 'from'>) {
  const videos: { id: string; created_at: string }[] = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await onlyPublicVideos(db.from('videos')
      .select('id, created_at'))
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Sitemap catalog unavailable: ${error.message}`);
    if (!data) throw new Error('Sitemap catalog returned no result');
    videos.push(...data);
    if (data.length < pageSize) return videos;
  }
}