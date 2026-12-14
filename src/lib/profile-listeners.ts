import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Public totals never expose the underlying listener identities. */
export function countProfileListeners(rows: Array<{ user_id: string | null }>, artistId: string): number {
  return new Set(rows.flatMap(row => row.user_id && row.user_id !== artistId ? [row.user_id] : [])).size;
}

/** Called server-side only; count all-time qualified events without returning private rows. */
export async function getProfileTotalStreams(
  client: Pick<SupabaseClient<Database>, "from">,
  artistId: string,
): Promise<number | null> {
  try {
    const { count, error } = await client.from("stream_events")
      .select("id", { count: "exact", head: true })
      .eq("artist_id", artistId)
      .eq("valid_stream", true)
      .eq("is_suspicious", false)
      .eq("stream_environment", "live");
    return error ? null : count;
  } catch {
    return null;
  }
}
