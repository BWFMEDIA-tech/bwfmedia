// @auth-exempt: public read of non-sensitive data via anon-readable tables / narrow RLS.
import { countProfileListeners, getProfileTotalStreams } from "@/lib/profile-listeners";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { computeStreaks, getArtistTitle } from "@/lib/artist-titles";
import { dedupeArtistTracks } from "@/lib/artist-profile-tracks";
import { avatarObjectPath, publicArtworkPaths } from "@/lib/public-artwork";

export const getArtistMeta = createServerFn({ method: "GET" })
  .inputValidator((data: { id: string }) => {
    const id = typeof data?.id === "string" ? data.id.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error("Invalid artist id");
    }
    return { id };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb: any = supabaseAdmin;
    // Directory links use public_id; older links use the account id.
    // Resolve either before querying account-owned music, live rooms, and stats.
    const profileRes = await sb.from("profiles")
      .select("id, display_name, stage_name, avatar_url, banner_url, bio, genre, genres, member_since, created_at, show_tips")
      .or(`id.eq.${data.id},public_id.eq.${data.id}`).maybeSingle();
    if (profileRes.error) throw new Error("Unable to load artist profile. Please try again.");
    const id: string = profileRes.data?.id ?? data.id;
    try {
      // Fetch the profile library stream first so the track limit applies to library rows only.
      const libRes = await sb.from("streams").select("id")
        .eq("host_id", id).eq("title", "__profile_library__").maybeSingle();
      const profileLibraryId: string | null = (libRes.data as any)?.id ?? null;
      const [queueRes, tracksRes, videosRes, streamsRes, socialsRes, trackListRes, videoListRes, profileStreamRes, totalStreams] = await Promise.all([
        sb.from("live_queue_public").select("artist_name, photo_url").eq("id", id).maybeSingle(),
        sb.from("play_tracks").select("like_count, dislike_count, stream_id").eq("artist_user_id", id),
        sb.from("videos").select("id", { count: "exact", head: true }).eq("user_id", id).eq("is_published", true).eq("review_status", "approved"),
        sb.from("streams").select("id").eq("host_id", id),
        sb.from("user_social_links")
          .select("provider, url, handle, sort_order")
          .eq("user_id", id).eq("enabled", true).order("sort_order", { ascending: true }),
        (() => {
          let q = sb.from("play_tracks")
            .select("id, source_track_id, title, cover_url, like_count, dislike_count, play_count, duration_seconds, created_at, audio_url, stream_id")
            .eq("artist_user_id", id);
          // Songs that played in the arena are public; profile-library
          // uploads stay "queued" and must show on the artist's profile too.
          // Queued rows in other streams (arena submission mirrors) stay hidden.
          q = profileLibraryId
            ? q.or(`status.in.(playing,completed),and(status.eq.queued,stream_id.eq.${profileLibraryId})`)
            : q.in("status", ["playing", "completed"]);
          return q.order("like_count", { ascending: false }).limit(200);
        })(),
        sb.from("videos")
          .select("id, title, thumbnail_path, external_url, created_at")
          .eq("user_id", id)
          .eq("is_published", true)
          .eq("review_status", "approved")
          .order("created_at", { ascending: false })
          .limit(8),
        // The artist's profile library lives in a dedicated hidden stream
        // ("__profile_library__"). Arena submissions create mirror
        // play_tracks rows in the arena's stream — those must NOT appear
        // on the profile, or every submission duplicates the track.
        Promise.resolve({ data: profileLibraryId ? { id: profileLibraryId } : null }),
        getProfileTotalStreams(sb, id),
      ]);

      const p = profileRes.data ?? {};
      const q = queueRes.data ?? {};
      const tracks = (tracksRes.data ?? []) as Array<{ like_count: number; dislike_count: number }>;
      const streamIds = ((streamsRes.data ?? []) as Array<{ id: string }>).map((s) => s.id);

      // Real likes across the platform: play_votes upvotes (mirrored into
      // play_tracks.like_count by trigger) + hearts from track_likes.
      const trackIdsRes = await sb
        .from("play_tracks").select("id").eq("artist_user_id", id);
      const trackIds = ((trackIdsRes.data ?? []) as Array<{ id: string }>).map((t) => t.id);
      let heartLikes = 0;
      if (trackIds.length) {
        const { count } = await sb
          .from("track_likes")
          .select("track_id", { count: "exact", head: true })
          .in("track_id", trackIds);
        heartLikes = count ?? 0;
      }

      // Tip earnings are private: only the artist viewing their own profile sees them.
      let viewerId: string | null = null;
      try {
        const auth = getRequestHeader("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (token) viewerId = (await supabaseAdmin.auth.getUser(token)).data.user?.id ?? null;
      } catch { viewerId = null; }
      let tipsCents = 0;
      const showTips = !!(profileRes.data as any)?.show_tips;
      if (streamIds.length && (viewerId === id || showTips)) {
        const { data: tipsRows } = await sb
          .from("tips").select("amount_cents")
          .in("stream_id", streamIds).eq("status", "paid");
        tipsCents = (tipsRows ?? []).reduce(
          (acc: number, r: { amount_cents: number }) => acc + (r.amount_cents ?? 0), 0,
        );
      }

      // Arena title + win streaks from completed battle matches
      const matchesRes = await sb
        .from("battle_matches")
        .select("winner_id, ended_at, updated_at, created_at")
        .eq("status", "completed")
        .or(`artist_a_id.eq.${id},artist_b_id.eq.${id}`)
        .order("ended_at", { ascending: true })
        .limit(5000);
      const timeline = (matchesRes.data ?? []).map((m: any) => ({
        winnerId: m.winner_id as string | null,
        at: (m.ended_at ?? m.updated_at ?? m.created_at) as string,
      }));
      const battleWins = timeline.filter((m: any) => m.winnerId === id).length;
      const { currentStreak, bestStreak } = computeStreaks(timeline, id);
      const title = getArtistTitle(battleWins);

      const profileStreamId = (profileStreamRes.data as any)?.id ?? null;
      const artistTracks = dedupeArtistTracks(
        (trackListRes.data ?? []) as Array<any>,
        profileStreamId,
      );
      const songCount = artistTracks.length;
      const voteLikes = tracks.reduce((a, r) => a + (r.like_count ?? 0), 0);
      const likeCount = voteLikes + heartLikes;
      const genres: string[] = Array.isArray(p.genres) ? p.genres : [];
      const genre = (p.genre as string | null) ?? (genres[0] ?? null);

      // Pre-sign private avatar-bucket URLs server-side so the client
      // doesn't fire a `signAvatarUrl` POST per image after first paint.
      const presign = async (raw: string | null): Promise<string | null> => {
        if (!raw) return raw;
        const path = avatarObjectPath(raw);
        if (!path) return raw.includes("/avatars/") ? null : raw;
        if (!allowedArtwork.has(path)) return null;
        // SignedImg resolves approved R2 references through the shared provider-aware signer.
        if (raw.startsWith("r2://")) return raw;
        const { data: s } = await sb.storage.from("avatars").createSignedUrl(path, 3600);
        return s?.signedUrl ?? null;
      };

      const rawPhoto = (p.avatar_url as string | null) ?? (q.photo_url as string | null) ?? null;
      const rawBanner = (p.banner_url as string | null) ?? null;
      // Show the artist's own songs from their profile library AND from
      // arena submissions, deduplicated so a song never appears twice.
      // Show every song (no 8-song cap) so the full catalog is visible.
      const trackList = artistTracks;
      const artworkPaths = [rawPhoto, rawBanner, ...trackList.map((t) => t.cover_url)]
        .flatMap((raw) => {
          const path = typeof raw === "string" ? avatarObjectPath(raw) : null;
          return path ? [path] : [];
        });
      const allowedArtwork = await publicArtworkPaths(sb, artworkPaths);

      // Song covers keep their stable reference: the page requests small resized
      // copies itself, so one link per song is never prepared here.
      const coverReference = (raw: string | null): string | null => {
        if (!raw) return raw;
        const path = avatarObjectPath(raw);
        if (!path) return raw.includes("/avatars/") ? null : raw;
        return allowedArtwork.has(path) ? raw : null;
      };
      const [photoSigned, bannerSigned] = await Promise.all([presign(rawPhoto), presign(rawBanner)]);
      const trackCovers = trackList.map((t) => coverReference(t.cover_url ?? null));
      const tracksSigned = trackList.map((t, i) => ({ ...t, cover_url: trackCovers[i] }));

      // Only a public aggregate leaves this handler; private listener IDs stay server-side.
      let monthlyListeners: number | null = null;
      const listeners: Array<{ user_id: string | null }> = [];
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      for (let page = 0; page < 100; page++) {
        const result = await sb.from("stream_events").select("user_id")
          .eq("artist_id", id).eq("valid_stream", true).eq("is_suspicious", false)
          .eq("stream_environment", "live").gte("created_at", since)
          .order("id").range(page * 1000, page * 1000 + 999);
        if (result.error) break;
        const rows = result.data ?? [];
        listeners.push(...rows);
        if (rows.length < 1000) { monthlyListeners = countProfileListeners(listeners, id); break; }
      }
      return {
        monthlyListeners,
        artistId: id,
        exists: !!profileRes.data,
        name: (p.stage_name as string | null) ?? (p.display_name as string | null) ?? (q.artist_name as string | null) ?? null,
        photo: photoSigned,
        banner: bannerSigned,
        bio: (p.bio as string | null) ?? null,
        location: null as string | null,
        genre,
        memberSince: (p.member_since as string | null) ?? (p.created_at as string | null) ?? null,
        stats: {
          totalStreams,
          songs: songCount,
          videos: videosRes.count ?? 0,
          likes: likeCount,
          tipsCents,
          showTips,
          battleWins,
          currentStreak,
          bestStreak,
        },
        title,
        socials: (socialsRes.data ?? []) as Array<{ provider: string; url: string; handle: string | null }>,
        tracks: tracksSigned as Array<{
          id: string; title: string; cover_url: string | null;
          like_count: number; dislike_count: number; play_count: number;
          duration_seconds: number | null; created_at: string;
          audio_url: string | null;
        }>,
        videos: (videoListRes.data ?? []) as Array<{
          id: string; title: string; thumbnail_path: string | null;
          external_url: string | null; created_at: string;
        }>,
      };
    } catch {
      return {
        artistId: id,
        monthlyListeners: null as number | null,
        exists: false,
        name: null as string | null, photo: null as string | null,
        banner: null as string | null, bio: null as string | null,
        location: null as string | null, genre: null as string | null,
        memberSince: null as string | null,
        stats: { totalStreams: null as number | null, songs: 0, videos: 0, likes: 0, tipsCents: 0, battleWins: 0, currentStreak: 0, bestStreak: 0 },
        title: null,
        socials: [] as Array<{ provider: string; url: string; handle: string | null }>,
        tracks: [] as Array<{ id: string; title: string; cover_url: string | null; like_count: number; dislike_count: number; play_count: number; duration_seconds: number | null; created_at: string; audio_url: string | null }>,
        videos: [] as Array<{ id: string; title: string; thumbnail_path: string | null; external_url: string | null; created_at: string }>,
      };
    }
  });