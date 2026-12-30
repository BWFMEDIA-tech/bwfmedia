import { appShareUrl } from "@/lib/app-host";
import defaultAvatar from "@/assets/default-artist-avatar.png.asset.json";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { ArtistMerchSection } from "@/components/merch/ArtistMerchSection";
import { ArtistStatusBeacon } from "@/components/artist/ArtistStatusBeacon";
import { ArtistStoreSection } from "@/components/store/ArtistStoreSection";
import { ArtistEventsSection } from "@/components/artist/ArtistEventsSection";
import { PwywStorefront, PwywPriceDialog } from "@/components/pwyw/PwywStorefront";
import { ProfilePwywPicker } from "@/components/pwyw/ProfilePwywPicker";
import { listPwywProducts, listMyPurchasedTracks, createPwywDownload } from "@/lib/pwyw.functions";
import { pwywProductForTrack } from "@/lib/pwyw-profile";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import {
  BadgeCheck, MapPin, Music2, Play, Pause, Heart, Share2, MoreHorizontal,
  UserPlus, Instagram, Youtube, Twitter, Facebook, Link2,
  ListMusic, ThumbsUp, Headphones, Settings,
  Upload, Image as ImageIcon, FileText, Music, Video as VideoIcon,
  DollarSign as Dollar, Trophy, Flame, Crown, Camera, Download, Loader2,
} from "lucide-react";
import { getArtistMeta } from "@/lib/artist-meta.functions";
import { useSuspenseQuery, useQuery, useMutation, useQueryClient, queryOptions } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { TrialGate } from "@/components/site/TrialGate";
import { hasArtistTools } from "@/lib/artist-navigation";
import { usePlayer } from "@/lib/player-context";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { RankBadge, RankBadgeCollection } from "@/components/rank/RankBadge";
import { FoundingBadge } from "@/components/founding/FoundingBadge";
import { getMyTrackLikes, toggleTrackLike } from "@/lib/track-likes.functions";
import { PLAY_COUNT_EVENT } from "@/lib/player-context";
import {
  getArtistFollowStats,
  getIsFollowingArtist,
  toggleArtistFollow,
} from "@/lib/artist-follows.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useAudioPeaks } from "@/lib/useAudioPeaks";
import { FollowersModal } from "@/components/artist/FollowersModal";
import { SignedImg } from "@/components/ui/signed-img";
import { TipModal } from "@/components/stream/TipModal";
import { ProfileLiveBar } from "@/components/artist/ProfileLiveBar";
import { ProfileBattleCard } from "@/components/artist/ProfileBattleCard";
import { ArtistLiveRoom } from "@/components/artist/ArtistLiveRoom";
import { ActivateArtistButton } from "@/components/artist/ActivateArtistButton";
import { ProfilePlatformLinks } from "@/components/artist/ProfilePlatformLinks";
import { ProfileMessageButton } from "@/components/artist/ProfileMessageButton";
import { useSignedVideoUrl } from "@/lib/video-urls";
import { Button } from "@/components/ui/button";
import { ContentSafetyMenu } from "@/components/safety/ContentSafetyMenu";

function ProfileVideoCard({ v }: { v: { id: string; title: string; thumbnail_path: string | null; created_at: string } }) {
  const thumb = useSignedVideoUrl(v.thumbnail_path && !/^https?:/.test(v.thumbnail_path) ? v.thumbnail_path : null);
  const src = v.thumbnail_path && /^https?:/.test(v.thumbnail_path) ? v.thumbnail_path : thumb;
  return (
    <Link to="/videos/$id" params={{ id: v.id }} className="block">
      <div className="relative aspect-video rounded-lg overflow-hidden bg-gradient-to-br from-zinc-800 to-zinc-950 group cursor-pointer">
        {src && <img src={src} alt={v.title} className="absolute inset-0 h-full w-full object-cover" />}
        <div className="absolute inset-0 grid place-items-center bg-black/20">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-black/60 backdrop-blur group-hover:scale-110 transition"><Play className="h-4 w-4 fill-current" /></div>
        </div>
      </div>
      <div className="mt-2 text-sm font-medium truncate">{v.title}</div>
      <div className="text-xs text-white/40">{new Date(v.created_at).toLocaleDateString()}</div>
    </Link>
  );
}
import { useLiveStageFeed } from "@/lib/use-live-stage-navigation";
import { profileLiveSession } from "@/lib/profile-live";
import { listLiveStreams } from "@/lib/live-broadcast.functions";
import { artistLivePreview, livePreviewImage } from "@/lib/live-card/preview";

const artistMetaOptions = (id: string) =>
  queryOptions({
    queryKey: ["artist-meta", id],
    queryFn: () => getArtistMeta({ data: { id } }),
    refetchInterval: 60_000,
  });

export const Route = createFileRoute("/artist/$id")({
  loader: async ({ params }) => {
    const [artist, directory] = await Promise.all([
      getArtistMeta({ data: { id: params.id } }),
      listLiveStreams({ data: {} }).catch(() => ({ streams: [] })),
    ]);
    return { ...artist, livePreview: artistLivePreview(directory.streams, artist.artistId) };
  },
  head: ({ params, loaderData }) => {
    const name = loaderData?.name?.trim() || "Artist Profile";
    const live = loaderData?.livePreview ?? null;
    const title = live ? `${name} is live — ${live.title} | TUNEVIO` : `${name} — TUNEVIO`;
    const desc = live ? `Join ${name} live on TUNEVIO. ${live.title}. Watch, connect and grow.` : `Stream ${name}'s music, watch live sessions, support with tips, and join the community on TUNEVIO — the creator-powered entertainment platform.`;
    const url = `https://tunevio.com/artist/${params.id}`;
    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: desc },
      { property: "og:title", content: title },
      { property: "og:description", content: desc },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: url },
    ];
    const shareImage = livePreviewImage(loaderData?.artistId ?? params.id, live) ?? (loaderData?.photo?.startsWith("https://") ? loaderData.photo : null);
    if (shareImage) {
      meta.push({ property: "og:image", content: shareImage });
      meta.push({ name: "twitter:image", content: shareImage });
      if (live) {
        meta.push({ property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { property: "og:image:type", content: "image/png" }, { property: "og:image:alt", content: `${name} — ${live.title} — TUNEVIO live card` });
      }
    }
    return {
      meta,
      links: [{ rel: "canonical", href: url }],
      scripts: [{
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          mainEntity: {
            "@type": "Person",
            name,
            url,
            ...(loaderData?.photo ? { image: loaderData.photo } : {}),
          },
        }),
      }],
    };
  },
  component: GatedArtistProfilePage,
  errorComponent: () => <div className="px-6 py-16 text-center text-foreground"><h1 className="text-2xl font-semibold">Unable to load artist</h1><p className="mt-2 text-muted-foreground">Please refresh and try again.</p></div>,
  notFoundComponent: () => <div className="px-6 py-16 text-center text-foreground">Artist not found.</div>,
});

const RED = "#00E6FF";

type ArtistView = {
  id: string;
  name: string;
  handle: string;
  photo: string | null;
  banner?: string | null;
};

const SOCIAL_ICONS: Record<string, any> = {
  instagram: Instagram, youtube: Youtube, twitter: Twitter, x: Twitter,
  facebook: Facebook, tiktok: Music2, spotify: Music2, soundcloud: Music2,
  website: Link2,
};

function GatedArtistProfilePage() {
  const { id: routeId } = useParams({ from: "/artist/$id" });
  const { data: meta } = useSuspenseQuery(artistMetaOptions(routeId));
  const { user } = useAuth();
  return (
    // Charging paused per owner request: no card required to use the platform yet. Re-enable by restoring enabled={!!user && user.id === meta.artistId}.
    <TrialGate enabled={false}>
      <ArtistProfilePage />
    </TrialGate>
  );
}

function ArtistProfilePage() {
  const { id: routeId } = useParams({ from: "/artist/$id" });
  const { data: meta } = useSuspenseQuery(artistMetaOptions(routeId));
  const id = meta.artistId;
  const [tip, setTip] = useState<number>(5);
  const auth = useAuth();
  const { user, isAuthenticated } = auth;
  const isOwner = !!user && user.id === id;
  const ownerTools = isOwner && hasArtistTools(auth.roles);
  const queryClient = useQueryClient();
  const liveFeed = useLiveStageFeed();
  const live = profileLiveSession(liveFeed.entries, id);
  const onLiveEnded = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["live-stage-navigation"] });
  }, [queryClient]);

  const profileComplete = !!(meta?.name && (meta?.bio || meta?.photo));
  const isBlank = !meta?.name && !meta?.photo && !meta?.bio
    && (meta?.tracks?.length ?? 0) === 0 && (meta?.videos?.length ?? 0) === 0;
  const notFound = (meta as any)?.exists === false;
  const name = meta?.name?.trim() || (isOwner ? "Your Artist Profile" : "Artist");
  const artist: ArtistView = {
    id,
    name,
    handle: meta?.name ? "@" + name.toLowerCase().replace(/[^a-z0-9]+/g, "") : "",
    photo: meta?.photo ?? null,
    banner: meta?.banner ?? null,
  };
  const initials = useMemo(
    () => name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase(),
    [name],
  );

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#070708] text-white grid place-items-center px-6">
        <div className="max-w-md w-full rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
          <h1 className="font-anton text-3xl uppercase">Profile not found</h1>
          <p className="mt-2 text-sm text-white/60">This artist page doesn’t exist or has been removed.</p>
          <Link to="/artists" className="mt-5 inline-block rounded-full px-5 py-2 text-sm font-semibold text-black" style={{ background: RED }}>
            Browse artists
          </Link>
        </div>
      </div>
    );
  }

  if (live?.kind === "stream") {
    const topTrack = [...(meta?.tracks ?? [])].sort((a, b) => (b.play_count ?? 0) - (a.play_count ?? 0))[0];
    return (
      <ArtistLiveRoom
        key={live.id}
        stream={live}
        artist={{ ...artist, genre: meta?.genre ?? null, featuredTrack: topTrack ? { title: topTrack.title, cover: topTrack.cover_url, plays: topTrack.play_count ?? 0 } : null, tracks: (meta?.tracks ?? []).map((t) => ({ id: t.id, title: t.title, cover_url: t.cover_url })) }}
        followSlot={!isOwner ? <><FollowButton artistId={id} /><ContentSafetyMenu target={{ targetType: 'profile', targetId: id }} userId={id} label={name} /></> : null}
        platformSlot={<><RankBadgeCollection userId={id} /><ProfilePlatformLinks links={meta.socials ?? []} isOwner={isOwner} /><ArtistEventsSection artistId={id} isOwner={ownerTools} /></>}
        onEnded={onLiveEnded}
      />
    );
  }

  return (
    <div className="artist-profile-page min-h-screen bg-background text-foreground pb-28">
      <main className="mx-auto max-w-[1400px] px-4 md:px-6 py-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6 min-w-0">
          <HeroBanner
            artist={artist}
            location={meta?.location ?? null}
            genre={meta?.genre ?? null}
            memberSince={meta?.memberSince ?? null}
            isOwner={isOwner}
            canUseTools={hasArtistTools(auth.roles)}
          />
          <ProfileLiveBar live={live} isOwner={ownerTools} />
          <RankBadgeCollection userId={id} />
          {liveFeed.isError && <p role="status" className="text-sm text-muted-foreground">Live status is temporarily unconfirmed.</p>}
          <ProfilePlatformLinks links={meta.socials ?? []} isOwner={isOwner} />
          <ArtistEventsSection artistId={id} isOwner={ownerTools} />
          {isOwner && !profileComplete && <OwnerSetupCard hasPhoto={!!artist.photo} hasBanner={!!artist.banner} hasBio={!!meta?.bio} hasTracks={(meta?.tracks?.length ?? 0) > 0} />}
          {(meta?.bio || (meta?.socials?.length ?? 0) > 0) && (
            <AboutBlock name={artist.name} bio={meta?.bio ?? null} />
          )}
          {isBlank && !isOwner ? (
            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
              <p className="text-sm text-white/70">This artist hasn’t set up their profile yet.</p>
              <p className="mt-1 text-xs text-white/40">Music, videos and stats will show up here once they do.</p>
            </section>
          ) : (
            <>
              <StatsRow stats={meta?.stats ?? { songs: 0, videos: 0, likes: 0, tipsCents: 0, battleWins: 0, currentStreak: 0, bestStreak: 0 }} title={meta?.title ?? null} />
              <ProfileBattleCard artistId={id} />
              <PopularTracks artistId={id} tracks={meta?.tracks ?? []} isOwner={isOwner} artistName={artist.name} isAuthenticated={isAuthenticated} />
              <MusicVideos videos={meta?.videos ?? []} isOwner={isOwner} />
              <PwywStorefront artistId={id} />
              <ArtistMerchSection userId={id} />
              <ArtistStoreSection artistId={id} />
            </>
          )}
        </div>
        <aside className={`space-y-4${isBlank && !isOwner ? " hidden" : ""}`}>
          <SupportArtist
            tip={tip}
            setTip={setTip}
            artistId={id}
            isOwner={isOwner}
            isAuthenticated={isAuthenticated}
            auth={auth}
          />
          {ownerTools && <OwnerQuickLinks />}
        </aside>
      </main>
    </div>
  );
}

function HeroBanner({
  artist, location, genre, memberSince, isOwner, canUseTools = true,
}: {
  artist: ArtistView; isOwner: boolean; canUseTools?: boolean;
  location: string | null; genre: string | null; memberSince: string | null;
}) {
  const memberSinceLabel = memberSince
    ? new Date(memberSince).toLocaleDateString(undefined, { month: "short", year: "numeric" })
    : null;
  return (
    <section className="artist-cinematic-header" aria-label="Artist profile header">
      <div className="artist-cinematic-cover">
        <SignedImg src={artist.banner || artist.photo || defaultAvatar.url} alt="" data-crop
          displayWidth={640} loading="eager" fetchPriority="high" className="h-full w-full object-cover" />
        <div className="artist-cinematic-shade" />
        {isOwner && <Button asChild variant="outline" size="icon" className="artist-cover-edit rounded-full">
          <Link to="/settings/profile" aria-label="Edit cover image" title="Edit cover image"><Camera className="h-5 w-5" /></Link>
        </Button>}
      </div>
      <div className="artist-cinematic-identity">
        <div className="artist-header-portrait relative shrink-0">
          <div className="h-full w-full overflow-hidden rounded-full bg-card ring-4 ring-background">
            <SignedImg src={artist.photo || defaultAvatar.url} alt={artist.name} data-crop loading="eager"
              className="h-full w-full object-cover" />
          </div>
          <ArtistStatusBeacon userId={artist.id} className="bottom-2 right-2 h-4 w-4" />
          {isOwner && <Button asChild variant="outline" size="icon" className="absolute -top-1 right-0 rounded-full bg-card">
            <Link to="/settings/profile" aria-label="Edit profile photo" title="Edit profile photo"><Camera className="h-4 w-4" /></Link>
          </Button>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-brand-silver">
            <Music2 className="h-3.5 w-3.5 text-brand-cyan" /> Artist
          </div>
          <div className="flex items-center gap-3">
            <h1 className="artist-header-name">{artist.name}</h1>
            <RankBadge userId={artist.id} size="xl" />
            <FoundingBadge userId={artist.id} size="xl" />
          </div>
          <FollowCounts artistId={artist.id} />
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {genre && <span>{genre}</span>}
            {location && <span>{location}</span>}
            {memberSinceLabel && <span>Member since {memberSinceLabel}</span>}
          </div>
        </div>
      </div>
      <div className="artist-header-actions flex min-w-0 flex-wrap items-center gap-3">
        {isOwner && !canUseTools ? <ActivateArtistButton>Become an artist to go live</ActivateArtistButton>
          : !isOwner ? <FollowButton artistId={artist.id} /> : null}
        <ProfileMessageButton artistId={artist.id} compact />
        <Button variant="outline" className="h-11 shrink-0 rounded-full border-brand-silver/40 px-3 sm:px-5" onClick={() => shareProfile(artist.name)}><Share2 className="h-4 w-4" /> Share</Button>
        {isOwner ? <Button asChild variant="ghost" size="icon" className="h-11 w-11 shrink-0"><Link to="/settings/profile" aria-label="Edit artist profile" title="Edit artist profile"><Settings className="h-5 w-5" /></Link></Button>
          : null}
        {isOwner && canUseTools && <Button asChild variant="default" className="h-11 shrink-0 rounded-full bg-brand-cyan px-4 text-xs font-semibold text-(--brand-ink) hover:bg-brand-cyan/90 focus-visible:ring-brand-cyan sm:text-sm">
          <Link to="/settings/music-media"><Upload className="h-4 w-4" /> Upload Music</Link>
        </Button>}
      </div>
    </section>
  );
}

function PillButton({ icon: Icon, label, onClick }: { icon: any; label: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold text-white transition hover:bg-white/[0.08]"
      style={{
        borderColor: "color-mix(in srgb, var(--brand-blue) 40%, transparent)",
        background: "color-mix(in srgb, var(--brand-blue) 8%, transparent)",
        boxShadow: "inset 0 0 18px color-mix(in srgb, var(--brand-blue) 12%, transparent)",
      }}
    >
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

function FollowButton({ artistId }: { artistId: string }) {
  const { isAuthenticated } = useAuth();
  const qc = useQueryClient();
  const fetchStats = useServerFn(getArtistFollowStats);
  const fetchIsFollowing = useServerFn(getIsFollowingArtist);
  const toggleFn = useServerFn(toggleArtistFollow);
  const [followersOpen, setFollowersOpen] = useState(false);

  const statsQ = useQuery({
    queryKey: ["artist-follow-stats", artistId],
    queryFn: () => fetchStats({ data: { artistId } }),
    refetchInterval: 30_000,
  });
  const followingQ = useQuery({
    queryKey: ["artist-following", artistId],
    queryFn: () => fetchIsFollowing({ data: { artistId } }),
    enabled: isAuthenticated,
  });

  const mut = useMutation({
    mutationFn: () => toggleFn({ data: { artistId } }),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["artist-follow-stats", artistId] });
      const previous = qc.getQueryData<{ count: number }>(["artist-follow-stats", artistId]);
      qc.setQueryData(["artist-follow-stats", artistId], { ...(previous ?? {}), count: Math.max(0, (previous?.count ?? 0) + (following ? -1 : 1)) });
      qc.setQueryData(["artist-following", artistId], { following: !following });
      return { previous, following };
    },
    onSuccess: (res) => {
      qc.setQueryData(["artist-follow-stats", artistId], (old: any) => ({ ...(old ?? {}), count: res.count ?? old?.count ?? 0 }));
      qc.setQueryData(["artist-following", artistId], { following: res.following });
      void qc.invalidateQueries({ queryKey: ["artist-follow-stats", artistId] });
    },
    onError: (e: any, _vars, context) => {
      qc.setQueryData(["artist-follow-stats", artistId], context?.previous);
      qc.setQueryData(["artist-following", artistId], { following: context?.following ?? false });
      toast.error(e?.message ?? "Could not update follow");
    },
  });

  const following = followingQ.data?.following ?? false;
  const count = statsQ.data?.count ?? 0;

  const handleClick = () => {
    if (!isAuthenticated) {
      toast.error("Sign in to follow artists");
      return;
    }
    mut.mutate();
  };

  return (
    <>
      <div
        className={`inline-flex h-11 items-stretch rounded-full overflow-hidden border transition ${
          following ? "artist-follow-on" : ""
        }`}
        style={
          following
            ? undefined
            : {
                borderColor: "color-mix(in srgb, var(--brand-blue) 40%, transparent)",
                background: "color-mix(in srgb, var(--brand-blue) 8%, transparent)",
                boxShadow: "inset 0 0 18px color-mix(in srgb, var(--brand-blue) 12%, transparent)",
              }
        }
      >
        <Button variant="ghost"
          onClick={handleClick}
          disabled={mut.isPending}
          aria-pressed={following}
          className={`artist-follow-main inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold transition disabled:opacity-60 ${
            following
              ? ""
              : "text-white hover:bg-white/[0.08]"
          }`}
        >
          <UserPlus className="h-4 w-4" />
          <span>{following ? "Following" : "Follow"}</span>
        </Button>
        <Button variant="ghost"
          type="button"
          onClick={() => setFollowersOpen(true)}
          aria-label="View followers"
          className={`artist-follow-count px-3 text-xs tabular-nums border-l transition ${
            following
              ? ""
              : "text-white/70 hover:bg-white/[0.08]"
          }`}
          style={following ? undefined : { borderColor: "color-mix(in srgb, var(--brand-blue) 40%, transparent)" }}
        >
          {fmtNum(count)}
        </Button>
      </div>
      <FollowersModal artistId={artistId} open={followersOpen} onOpenChange={setFollowersOpen} />
    </>
  );
}

function AboutBlock({ name, bio }: { name: string; bio: string | null }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 md:p-6">
      <h2 className="text-lg font-semibold mb-2">About {name}</h2>
      {bio ? (
        <p className="text-sm text-white/70 leading-relaxed max-w-2xl whitespace-pre-wrap">{bio}</p>
      ) : (
        <p className="text-sm text-white/40 italic">No bio yet.</p>
      )}
    </section>
  );
}

function StatsRow({ stats, title }: { stats: { totalStreams?: number | null; songs: number; videos: number; likes: number; tipsCents: number; showTips?: boolean; battleWins: number; currentStreak: number; bestStreak: number }; title: { key: string; label: string; minWins: number; color: string } | null }) {
  const fmt = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
    return String(n);
  };
  const tips = stats.tipsCents > 0
    ? "$" + (stats.tipsCents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })
    : "$0";
  const items = [
    { icon: Headphones, label: "Total Streams", value: stats.totalStreams == null ? "—" : stats.totalStreams.toLocaleString() },
    { icon: ThumbsUp,   label: "Likes Received",  value: fmt(stats.likes) },
    ...(stats.showTips ? [{ icon: Dollar, label: "Tips Received", value: tips }] : []),
    { icon: Trophy,     label: "Battle Wins",     value: fmt(stats.battleWins) },
    { icon: Flame,      label: "Win Streak",      value: fmt(stats.currentStreak) },
  ];
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
      {(title || stats.currentStreak > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {title && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider"
              style={{ borderColor: `${title.color}66`, color: title.color, background: `${title.color}14` }}
              title={`${stats.battleWins} battle wins`}
            >
              <Crown className="h-3 w-3" />
              {title.label}
            </span>
          )}
          {[25, 10, 5].filter((m) => stats.currentStreak >= m).slice(0, 1).map((m) => (
            <span
              key={m}
              className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/40 bg-orange-400/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-orange-300"
              title={`Best streak: ${stats.bestStreak}`}
            >
              <Flame className="h-3 w-3" />
              {m} Win Streak
            </span>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {items.map((s) => (
          <div key={s.label} className="flex items-center gap-3">
            <s.icon className="h-4 w-4 shrink-0" style={{ color: RED }} />
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-widest text-white/50 truncate">{s.label}</div>
              <div className="text-lg font-bold leading-tight">{s.value}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function fmtNum(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n);
}

function TrackRow({
  ...args
}: Parameters<typeof TrackRowImpl>[0]) {
  return <TrackRowImpl {...args} />;
}

function MiniWaveform({
  seed, audioUrl, progress, active, disabled, onSeekFraction, className,
}: {
  seed: string;
  audioUrl: string | null;
  progress: number;
  active: boolean;
  disabled: boolean;
  onSeekFraction: (f: number) => void;
  className?: string;
}) {
  const BARS = 36;
  const realPeaks = useAudioPeaks(audioUrl, BARS);
  const fallback = useMemo(() => {
    // Deterministic pseudo-random heights from seed
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const out: number[] = [];
    for (let i = 0; i < BARS; i++) {
      h ^= h << 13; h >>>= 0;
      h ^= h >>> 17; h >>>= 0;
      h ^= h << 5;  h >>>= 0;
      const r = (h & 0xffff) / 0xffff;
      // Centered envelope so middle bars are a bit taller
      const env = 0.55 + 0.45 * Math.sin((i / (BARS - 1)) * Math.PI);
      out.push(Math.max(0.18, Math.min(1, r * env + 0.15)));
    }
    return out;
  }, [seed]);
  const heights = realPeaks ?? fallback;
  const isReal = !!realPeaks;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || !active) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const f = (e.clientX - rect.left) / rect.width;
    onSeekFraction(Math.min(1, Math.max(0, f)));
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-label={active ? "Seek within track" : "Track waveform preview"}
      className={`relative flex h-7 w-full items-end gap-[2px] ${active ? "cursor-pointer" : "cursor-default"} disabled:opacity-40 ${className ?? ""}`}
    >
      {heights.map((h, i) => {
        const played = (i + 0.5) / BARS <= progress;
        return (
          <span
            key={i}
            className="flex-1 rounded-[1px] transition-colors"
            style={{
              height: `${Math.round(h * 100)}%`,
              background: active
                ? (played ? "#00E6FF" : "rgba(255,255,255,0.22)")
                : (isReal ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.14)"),
            }}
          />
        );
      })}
    </button>
  );
}

function TrackRowImpl({
  id, index, title, coverUrl, audioUrl, durationSec, likeCount, playCount, liked, isPlaying,
  onTogglePlay, onStop, onToggleLike,
}: {
  id: string;
  index: number;
  title: string;
  coverUrl: string | null;
  audioUrl: string | null;
  durationSec: number | null;
  likeCount: number;
  playCount: number;
  liked: boolean;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
  onToggleLike: () => void;
}) {
  const player = usePlayer();
  const isCurrent = player.track?.id === id;
  const progressFrac = isCurrent && player.duration > 0
    ? Math.min(1, Math.max(0, player.progress / player.duration))
    : 0;
  const [detectedDur, setDetectedDur] = useState<number | null>(null);
  useEffect(() => {
    if (durationSec && durationSec > 0) return;
    if (!audioUrl) return;
    let cancelled = false;
    const audio = new Audio();
    audio.preload = "metadata";
    audio.src = audioUrl;
    const onMeta = () => {
      if (!cancelled && isFinite(audio.duration) && audio.duration > 0) {
        setDetectedDur(Math.round(audio.duration));
      }
    };
    audio.addEventListener("loadedmetadata", onMeta);
    return () => {
      cancelled = true;
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.src = "";
    };
  }, [audioUrl, durationSec]);
  const dur = durationSec && durationSec > 0 ? durationSec : detectedDur;

  return (
    <div role="listitem" className="grid grid-cols-[20px_36px_minmax(0,1fr)_140px] sm:grid-cols-[20px_36px_minmax(0,1fr)_140px_140px] gap-3 items-center py-2 text-sm group">
      <span className="text-white/40 text-xs">{index}</span>
      <button
        type="button"
        onClick={onTogglePlay}
        disabled={!audioUrl}
        aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
        className="relative h-9 w-9 rounded overflow-hidden bg-gradient-to-br from-zinc-700 to-zinc-900 disabled:opacity-50"
      >
        {coverUrl && <SignedImg src={coverUrl} alt="" data-crop="cover" className="tv-square-artwork h-full w-full object-cover" />}
        {audioUrl && (
          <span className={`absolute inset-0 flex items-center justify-center bg-black/55 transition-opacity ${isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
            {isPlaying
              ? <Pause className="h-4 w-4 text-white" fill="currentColor" />
              : <Play className="h-4 w-4 text-white" fill="currentColor" />}
          </span>
        )}
      </button>
      <div className="min-w-0 truncate">{title}</div>
      <MiniWaveform
        seed={id}
        audioUrl={audioUrl}
        progress={progressFrac}
        active={isCurrent}
        disabled={!audioUrl}
        onSeekFraction={(f) => {
          if (!isCurrent || !audioUrl) return;
          const d = player.duration > 0 ? player.duration : (dur ?? 0);
          if (d > 0) player.seek(f * d);
        }}
        className="hidden sm:block"
      />
      <div className="grid grid-cols-[56px_56px_16px] items-center justify-items-end gap-2 text-xs text-white/60">
        <button
          type="button"
          onClick={onToggleLike}
          aria-pressed={liked}
          aria-label={liked ? `Unlike ${title}` : `Like ${title}`}
          className={`inline-flex w-full items-center justify-end gap-1 rounded py-0.5 transition-colors ${liked ? "text-[#00E6FF]" : "text-white/60 hover:text-white"}`}
        >
          <Heart className="h-3.5 w-3.5 shrink-0" fill={liked ? "currentColor" : "none"} />
          <span className="tabular-nums">{fmtNum(likeCount)}</span>
        </button>
        <span
          className="inline-flex items-center justify-end gap-1 text-white/50"
          title={`${playCount.toLocaleString()} plays`}
          aria-label={`${playCount} plays`}
        >
          <Headphones className="h-3.5 w-3.5 shrink-0" />
          <span className="tabular-nums">{fmtNum(playCount)}</span>
        </span>
        <button
          type="button"
          onClick={onStop}
          aria-label={`Stop ${title}`}
          title="Stop"
          className={`text-white/60 hover:text-white transition-opacity ${isPlaying ? "opacity-0 group-hover:opacity-100" : "opacity-0 pointer-events-none"}`}
        >
          <span className="block h-3 w-3 bg-current rounded-[2px]" />
        </button>
      </div>
    </div>
  );
}

function PopularTracks({ artistId, tracks, isOwner, artistName, isAuthenticated }: { artistId: string; tracks: Array<{ id: string; title: string; cover_url: string | null; like_count: number; play_count: number; duration_seconds: number | null; audio_url: string | null }>; isOwner: boolean; artistName: string; isAuthenticated: boolean }) {
  const player = usePlayer();
  const preview = !isAuthenticated;
  const pwywQuery = useQuery({ queryKey: ["pwyw-products", artistId], queryFn: () => listPwywProducts({ data: { artistId } }) });
  const pwywProducts = (pwywQuery.data?.products ?? []) as any[];
  const [buying, setBuying] = useState<any | null>(null);
  const [showSignInModal, setShowSignInModal] = useState(false);
  const playable = tracks.filter((t) => !!t.audio_url).map((t) => ({
    id: t.id,
    title: t.title,
    artist: artistName,
    audioUrl: t.audio_url as string,
    coverUrl: t.cover_url,
    durationSec: t.duration_seconds,
    preview,
  }));

  useEffect(() => {
    if (!preview) { player.setPreviewLimitHandler(null); return; }
    player.setPreviewLimitHandler(() => setShowSignInModal(true));
    return () => player.setPreviewLimitHandler(null);
  }, [preview, player]);

  const trackIds = tracks.map((t) => t.id);
  const qc = useQueryClient();
  const myLikesQuery = useQuery({
    queryKey: ["my-track-likes", trackIds],
    queryFn: () => getMyTrackLikes({ data: { trackIds } }),
    enabled: isAuthenticated && trackIds.length > 0,
  });
  const likedSet = new Set(myLikesQuery.data?.liked ?? []);
  const ownedQuery = useQuery({
    queryKey: ["my-purchased-tracks", trackIds],
    queryFn: () => listMyPurchasedTracks({ data: { trackIds } }),
    enabled: isAuthenticated && !isOwner && trackIds.length > 0,
  });
  const owned = ownedQuery.data?.owned ?? {};
  const [downloadingId, setDownloadingId] = useState("");
  async function downloadOwned(trackId: string) {
    const purchaseId = owned[trackId];
    if (!purchaseId) return;
    setDownloadingId(trackId);
    try {
      const res = await createPwywDownload({ data: { purchaseId, trackId } });
      window.location.assign(res.url);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Download unavailable"); }
    finally { setDownloadingId(""); }
  }
  const [likeOverrides, setLikeOverrides] = useState<Record<string, { liked: boolean; count: number }>>({});
  const [playOverrides, setPlayOverrides] = useState<Record<string, number>>({});
  // The shared player saves each real playback start; mirror the saved count here.
  useEffect(() => {
    const onCount = (e: Event) => {
      const d = (e as CustomEvent<{ trackId: string; playCount: number }>).detail;
      if (d?.trackId) setPlayOverrides((m) => ({ ...m, [d.trackId]: d.playCount }));
    };
    window.addEventListener(PLAY_COUNT_EVENT, onCount);
    return () => window.removeEventListener(PLAY_COUNT_EVENT, onCount);
  }, []);

  const likeMutation = useMutation({
    mutationFn: (trackId: string) => toggleTrackLike({ data: { trackId } }),
    onMutate: async (trackId: string) => {
      const current = likeOverrides[trackId];
      const wasLiked = current ? current.liked : likedSet.has(trackId);
      const baseCount = current ? current.count : (tracks.find((t) => t.id === trackId)?.like_count ?? 0);
      const optimistic = { liked: !wasLiked, count: Math.max(0, baseCount + (wasLiked ? -1 : 1)) };
      setLikeOverrides((m) => ({ ...m, [trackId]: optimistic }));
      return { trackId };
    },
    onSuccess: (res, trackId) => {
      setLikeOverrides((m) => ({ ...m, [trackId]: { liked: res.liked, count: res.like_count } }));
      qc.invalidateQueries({ queryKey: ["my-track-likes"] });
    },
    onError: (_e, trackId) => {
      setLikeOverrides((m) => {
        const next = { ...m };
        delete next[trackId];
        return next;
      });
    },
  });

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold">Tracks</h2>
        {isOwner && tracks.length > 0 && <ProfilePwywPicker tracks={tracks} />}
      </div>
      {tracks.length === 0 ? (
        <div className="py-8 text-center text-sm text-white/50">
          {isOwner ? (
            <>
              <Music className="h-6 w-6 mx-auto mb-2 text-white/40" />
              <p>You haven't uploaded any tracks yet.</p>
              <Link to="/play" className="inline-flex mt-3 items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold text-white" style={{ background: RED }}>
                <Upload className="h-3.5 w-3.5" /> Upload Your First Track
              </Link>
            </>
          ) : (
            <p>No tracks yet.</p>
          )}
        </div>
      ) : (
        <div role="list" className="divide-y divide-white/5">
          {tracks.map((t, i) => {
            const override = likeOverrides[t.id];
            const liked = override ? override.liked : likedSet.has(t.id);
            const likeCount = override ? override.count : t.like_count;
            const isCurrent = player.track?.id === t.id;
            const isThisPlaying = isCurrent && player.isPlaying;
            const product = pwywProductForTrack(pwywProducts, t.id);
            return (
              <div key={t.id}>
              <TrackRow
                id={t.id}
                index={i + 1}
                title={t.title}
                coverUrl={t.cover_url}
                audioUrl={t.audio_url}
                durationSec={t.duration_seconds}
                likeCount={likeCount}
                playCount={playOverrides[t.id] ?? t.play_count ?? 0}
                liked={liked}
                isPlaying={isThisPlaying}
                onTogglePlay={() => {
                  if (!t.audio_url) return;
                  const track = { id: t.id, title: t.title, artist: artistName, audioUrl: t.audio_url, coverUrl: t.cover_url, durationSec: t.duration_seconds, preview };
                  if (isCurrent) {
                    player.toggle();
                  } else {
                    player.play(track, playable);
                  }
                }}
                onStop={() => { if (isCurrent) player.pause(); }}
                onToggleLike={() => {
                  if (!isAuthenticated) { setShowSignInModal(true); return; }
                  if (likeMutation.isPending) return;
                  likeMutation.mutate(t.id);
                }}
              />
              {owned[t.id] ? (
                <div className="flex justify-end pb-2">
                  <button type="button" onClick={() => void downloadOwned(t.id)} disabled={downloadingId === t.id} aria-label={`Download ${t.title}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand-cyan/50 bg-brand-cyan/10 px-3 text-xs font-semibold text-brand-cyan hover:bg-brand-cyan/20 disabled:opacity-60">
                    {downloadingId === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Download
                  </button>
                </div>
              ) : product && (
                <div className="flex justify-end pb-2">
                  <button type="button" onClick={() => setBuying(product)} aria-label={`Pay what you want for ${product.title}`} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-brand-cyan/50 px-3 text-xs font-semibold text-brand-cyan hover:bg-brand-cyan/10">
                    $ Pay What You Want{product.product_type !== "single" ? ` · ${product.product_type === "ep" ? "EP" : "Album"}: ${product.title}` : ""}
                  </button>
                </div>
              )}
              </div>
            );
          })}
        </div>
      )}
      {buying && <PwywPriceDialog product={buying} open={!!buying} onOpenChange={(o) => { if (!o) setBuying(null); }} />}
      <Dialog open={showSignInModal} onOpenChange={setShowSignInModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sign in to keep listening</DialogTitle>
            <DialogDescription>
              You've reached the 30-second preview. Create a free account or sign in to hear the full song.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowSignInModal(false)}
              className="px-4 py-2 rounded-full text-xs font-semibold border border-white/15 text-white/80 hover:bg-white/5"
            >
              Maybe later
            </button>
            <Link
              to="/signup"
              className="px-4 py-2 rounded-full text-xs font-semibold border border-white/15 text-white hover:bg-white/10"
            >
              Create account
            </Link>
            <Link
              to="/login"
              className="px-4 py-2 rounded-full text-xs font-semibold text-white"
              style={{ background: RED }}
            >
              Sign in
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function MusicVideos({ videos, isOwner }: { videos: Array<{ id: string; title: string; thumbnail_path: string | null; external_url: string | null; created_at: string }>; isOwner: boolean }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold">Music Videos</h2>
      </div>
      {videos.length === 0 ? (
        <div className="py-8 text-center text-sm text-white/50">
          {isOwner ? (
            <>
              <VideoIcon className="h-6 w-6 mx-auto mb-2 text-white/40" />
              <p>No videos uploaded yet.</p>
            </>
          ) : (
            <p>No videos yet.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {videos.map((v) => <ProfileVideoCard key={v.id} v={v} />)}
        </div>
      )}
    </section>
  );
}

function OwnerSetupCard({ hasPhoto, hasBanner, hasBio, hasTracks }: { hasPhoto: boolean; hasBanner: boolean; hasBio: boolean; hasTracks: boolean }) {
  const steps = [
    { done: hasPhoto,  icon: ImageIcon, label: "Upload profile photo", to: "/settings/profile" },
    { done: hasBanner, icon: ImageIcon, label: "Upload banner image",  to: "/settings/profile" },
    { done: hasBio,    icon: FileText,  label: "Add your bio",         to: "/settings/profile" },
    { done: hasTracks, icon: Music,     label: "Upload your first track", to: "/play" },
  ];
  return (
    <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#1a0606] to-[#0e0e10] p-5 md:p-6">
      <h2 className="text-lg font-bold mb-1">Complete Your Artist Profile</h2>
      <p className="text-sm text-white/60 mb-4">Finish setup so fans can discover your work.</p>
      <div className="grid sm:grid-cols-2 gap-2">
        {steps.map((s) => (
          <Link key={s.label} to={s.to} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${s.done ? "border-emerald-500/30 bg-emerald-500/5 text-white/70" : "border-white/10 bg-white/[0.03] hover:bg-white/[0.06]"}`}>
            <s.icon className="h-4 w-4 shrink-0" style={{ color: s.done ? undefined : RED }} />
            <span className="flex-1">{s.label}</span>
            <span className="text-xs">{s.done ? "✓" : "→"}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function OwnerQuickLinks() {
  return (
    <SideCard>
      <h3 className="text-sm font-semibold mb-3">Artist Tools</h3>
      <div className="space-y-2 text-sm">
        <Link to="/settings/profile" className="block px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10">Edit Profile</Link>
        <Link to="/play" className="block px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10">Upload a track</Link>
        <Link to="/artist-analytics" className="block px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10">Streaming analytics</Link>
        <Link to="/settings/merch" search={{ connected: false }} className="block px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10">Shopify Merch</Link>
      </div>
    </SideCard>
  );
}

/* ─────────── sidebar ─────────── */

function SideCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur p-4 ${className}`}>{children}</div>;
}


function SupportArtist({
  tip,
  setTip,
  artistId,
  isOwner,
  isAuthenticated,
  auth,
}: {
  tip: number;
  setTip: (n: number) => void;
  artistId: string;
  isOwner: boolean;
  isAuthenticated: boolean;
  auth: ReturnType<typeof useAuth>;
}) {
  const options = [5, 10, 25];
  const [open, setOpen] = useState(false);
  const [initial, setInitial] = useState<number>(10);
  const handle = (v: number) => {
    setTip(v);
    if (isOwner) {
      toast.info("You can't tip yourself.");
      return;
    }
    if (!isAuthenticated) {
      toast.error("Sign in to tip this artist.");
      return;
    }
    setInitial(v);
    setOpen(true);
  };
  return (
    <SideCard>
      <h3 className="text-sm font-semibold mb-3">Support This Artist</h3>
      <div className="grid grid-cols-4 gap-2">
        {options.map((v) => (
          <button
            key={v}
            onClick={() => handle(v)}
            className={`rounded-lg py-2 text-center border ${tip === v ? "text-white" : "border-white/10 bg-white/5 text-white/80"}`}
            style={tip === v ? { borderColor: RED, background: `${RED}1f` } : undefined}
          >
            <div className="text-sm font-bold" style={tip === v ? { color: RED } : undefined}>${v}</div>
            <div className="text-[10px] text-white/60">Tip</div>
          </button>
        ))}
        <button
          onClick={() => handle(10)}
          className="rounded-lg py-2 border border-white/10 bg-white/5 text-white/80 text-center"
        >
          <div className="text-sm font-bold">Other</div>
          <div className="text-[10px] text-white/60">Tip</div>
        </button>
      </div>
      {open && (
        <TipModal
          artistId={artistId}
          initialAmount={initial}
          title="Tip this artist"
          auth={auth}
          onClose={() => setOpen(false)}
        />
      )}
    </SideCard>
  );
}



async function shareProfile(name: string) {
  const url = typeof window !== "undefined" ? appShareUrl(window.location.pathname) : "";
  const data = { title: `${name} on Tunevio`, text: `Check out ${name} on Tunevio`, url };
  try {
    if (navigator.share) { await navigator.share(data); return; }
    await navigator.clipboard.writeText(url);
    toast.success("Profile link copied");
  } catch (e: any) {
    if (e?.name === "AbortError") return;
    try { await navigator.clipboard.writeText(url); toast.success("Profile link copied"); }
    catch { toast.error("Could not share profile"); }
  }
}

function FollowCounts({ artistId }: { artistId: string }) {
  const fetchStats = useServerFn(getArtistFollowStats);
  const q = useQuery({
    queryKey: ["artist-follow-stats", artistId],
    queryFn: () => fetchStats({ data: { artistId } }),
    refetchInterval: 30_000,
  });
  const d = q.data as { count?: number; followingCount?: number } | undefined;
  return (
    <div className="mt-2 flex gap-5 text-sm">
      <Link to="/artist/$id/connections" params={{ id: artistId }} search={{ tab: "followers" }} className="hover:underline"><b className="font-bold text-foreground tabular-nums">{fmtNum(d?.count ?? 0)}</b> <span className="text-muted-foreground">followers</span></Link>
      <Link to="/artist/$id/connections" params={{ id: artistId }} search={{ tab: "following" }} className="hover:underline"><b className="font-bold text-foreground tabular-nums">{fmtNum(d?.followingCount ?? 0)}</b> <span className="text-muted-foreground">following</span></Link>
    </div>
  );
}
