import { StreamThumbnailImage } from "@/components/stream/StreamThumbnailImage";
import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  readSavedDestinations,
  StreamDestinationSelector,
  StreamDestinationStatusList,
  writeSavedDestinations,
} from "@/components/stream/StreamDestinationSelector";
import { motion, AnimatePresence } from "framer-motion";
import {
  Radio, LayoutDashboard, Video, Users, Compass, Calendar, MessageSquare,
  Bell, BarChart3, DollarSign, Settings, Mic, MicOff, Camera, CameraOff,
  MonitorUp, UserPlus, Share2, MoreHorizontal, Eye, Circle, Send, Smile,
  Heart, Flame, Music2, PartyPopper, Sparkles, Crown, Copy, Check,
  CheckCircle2, X as XIcon, Instagram, Facebook, MessageCircle, Mail,
  Headphones, Wifi, PhoneOff, ChevronRight, GripVertical, ChevronLeft,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import hostImg from "@/assets/stream-host.jpg";
import guestImg from "@/assets/stream-guest.jpg";
import { useAuth } from "@/lib/auth-context";
import { useServerFn } from "@tanstack/react-start";
import { createStreamInvite } from "@/lib/invites.functions";
import { startOrResumeStream, endStream } from "@/lib/streams.functions";
import { LIVE_CATEGORIES } from "@/lib/live-categories";
import { getMyActiveStream } from "@/lib/streams.functions";
import { broadcastStreamStarted } from "@/lib/live-broadcast.functions";
import { getLiveKitToken } from "@/lib/livekit.functions";
import { StudioLiveStageContent, StudioCameraPublishSync, useStudioStreamSpotlight } from "@/components/studio/StudioLiveStage";
import { LiveChat } from "@/components/stream/LiveChat";
import { HostEarningsCard } from "@/components/stream/HostEarningsCard";
import { useStageState } from "@/lib/useStageState";
import { ModeToggle } from "@/components/stream/ModeToggle";
import { StudioStageRoom, StudioAudienceRow } from "@/components/studio/StudioStageRoom";
import { setHostTransferMode as setHostTransferModeFn, updateStreamMode } from "@/lib/stage.functions";
import { StageAudioShell } from "@/components/stream/StageAudioShell";


import { RaiseHandPanel } from "@/components/stream/RaiseHandPanel";
import { supabase } from "@/integrations/supabase/client";
import { useStagePresence } from "@/lib/use-stage-presence";
import { PlayArenaView } from "@/routes/play.$room";
import { ArtistChallengesPanel } from "@/components/stream/ArtistChallengesPanel";
import { useArtistSubscription } from "@/hooks/useArtistSubscription";
import { MediaEngineProvider } from "@/lib/media-engine/MediaEngineContext";
import { LiveProductionDashboard } from "@/components/studio/LiveProductionDashboard";
import { IDENTITY_COLUMNS, effectiveIdentity } from "@/lib/host-identity";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StreamThumbnailDialog } from "@/components/stream/StreamThumbnailDialog";
import { ImageIcon } from "lucide-react";
import { setStreamDestinations } from "@/lib/stream-platforms.functions";
import { getPlatform, type StreamPlatformKey } from "@/lib/stream-platforms/registry";
import {
  StudioLayoutProvider,
  StudioColumn,
  StudioBlock,
  CustomizeLayoutButton,
  type StudioBlockDef,
} from "@/components/studio/StudioLayoutCustomizer";

/* ---------- Admin-only layout customization (presentation only) ---------- */
const STUDIO_BLOCKS: StudioBlockDef[] = [
  { id: "production", label: "Live Production Dashboard" },
  { id: "promotion", label: "Promotion Mode" },
  { id: "liveroom", label: "Live Room / Stage" },
  { id: "battle", label: "Freestyle Battle" },
  { id: "stage", label: "Stage — Host, Artist & Co-Host" },

  { id: "invite", label: "Invite Guest" },
  { id: "earnings", label: "Live Earnings" },
  { id: "chat", label: "Live Chat" },
  { id: "audience", label: "Audience" },
];


export const Route = createFileRoute("/stream-studio")({
  head: () => ({
    meta: [
      { title: "Tunevio Stream Studio — Music Reviews & Podcasts" },
      { name: "description", content: "Premium live streaming studio for Tunevio. Host music reviews and podcasts with LiveKit-powered video, live chat, tips, and real-time analytics." },
      { property: "og:title", content: "Tunevio Stream Studio" },
      { property: "og:description", content: "Cinematic dark-themed live streaming dashboard built for artists and creators." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StreamStudioGuard,
});

function StreamStudioGuard() {
  const auth = useAuth();
  const navigate = useNavigate();
  const artistSub = useArtistSubscription();
  // Stream Now / hosting tools are reserved for admins, managers, and hosts.
  // Artists join existing stages as guests — they do NOT get broadcasting
  // controls, the host studio, or the ability to start a stream. Anyone with
  // only the "artist" role is bounced to their artist dashboard.
  const canBroadcast =
    auth.roles.includes("admin") ||
    auth.roles.includes("manager") ||
    auth.roles.includes("host");

  const isArtistOnly = !canBroadcast && auth.roles.includes("artist");
  // Kept so any future host-tier trial logic stays wired, but artists alone
  // never reach a paid-trial gate here — they're redirected away first.
  const needsTrial = false;
  void artistSub;

  useEffect(() => {
    if (auth.loading || auth.rolesLoading) return;
    if (!auth.isAuthenticated) {
      navigate({ to: "/login", replace: true });
      return;
    }
    if (isArtistOnly) {
      navigate({ to: "/artist-dashboard", replace: true });
      return;
    }
    if (!canBroadcast) {
      // Best-effort audit log of the blocked client-side access attempt.
      void supabase.from("stream_studio_access_log" as any).insert({
        user_id: auth.user?.id ?? null,
        reason: "non_broadcaster_client_route_access",
        route: "/stream-studio",
      } as any);
      navigate({ to: "/access-denied", replace: true });
      return;
    }
  }, [auth.loading, auth.rolesLoading, auth.isAuthenticated, canBroadcast, isArtistOnly, auth.user?.id, navigate]);

  if (auth.loading || auth.rolesLoading || !auth.isAuthenticated || !canBroadcast || isArtistOnly) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#07070d] text-white/60 text-sm">
        Checking permissions…
      </div>
    );
  }

  return <StreamStudio />;
}

/* ---------- Theme tokens ---------- */
const PURPLE = "#00E6FF";
const PURPLE_GLOW = "rgba(0,0,255,0.45)";
const BLUE = "#0000FF";

/* ---------- Sidebar ---------- */
const NAV: Array<{ icon: any; label: string; to: string; badge?: number }> = [
  { icon: LayoutDashboard, label: "Dashboard", to: "/admin/dashboard" },
  { icon: Video, label: "Stream Now", to: "/stream-studio" },
  { icon: Users, label: "Artists", to: "/artists" },
  { icon: Compass, label: "Discover", to: "/videos" },
  { icon: Calendar, label: "Events", to: "/events" },
  { icon: MessageSquare, label: "Messages", to: "/messages" },
  { icon: Bell, label: "Notifications", to: "/notifications" },
  { icon: BarChart3, label: "Insights", to: "/admin/dashboard" },
  { icon: DollarSign, label: "Earnings", to: "/earnings" },
  { icon: Crown, label: "Host Earnings", to: "/host-earnings" },
  { icon: Settings, label: "Settings", to: "/settings" },
];

function Sidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const auth = useAuth();
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const uid = auth.user?.id;
    if (!uid) { setUnreadMessages(0); setUnreadNotifs(0); return; }
    let cancelled = false;
    const load = async () => {
      const [{ count: msgCount }, { count: notifCount }] = await Promise.all([
        supabase.from("direct_messages").select("id", { count: "exact", head: true })
          .eq("recipient_id", uid).is("read_at", null),
        supabase.from("notifications").select("id", { count: "exact", head: true })
          .eq("user_id", uid).is("read_at", null),
      ]);
      if (cancelled) return;
      setUnreadMessages(msgCount ?? 0);
      setUnreadNotifs(notifCount ?? 0);
    };
    load();
    const ch = supabase
      .channel(`sidebar-counts-${uid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "direct_messages", filter: `recipient_id=eq.${uid}` }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, load)
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(ch); };
  }, [auth.user?.id]);

  const badgeFor = (label: string): number | undefined => {
    if (label === "Messages") return unreadMessages || undefined;
    if (label === "Notifications") return unreadNotifs || undefined;
    return undefined;
  };
  return (
    <aside className={cn("relative z-20 hidden lg:flex shrink-0 flex-col gap-2 border-r border-white/5 bg-[#0a0a12] transition-[width] duration-200", collapsed ? "w-[64px] items-center p-2" : "w-[240px] p-4")}>
      <div className={cn("flex w-full items-center", collapsed ? "justify-center py-2" : "justify-between px-2 py-3")}>
        {!collapsed && (
          <Link to="/home" className="text-2xl font-black tracking-tight text-white">Tunevio</Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand menu" : "Minimize menu"}
          title={collapsed ? "Expand menu" : "Minimize menu"}
          className="absolute -right-4 top-6 z-30 flex h-8 w-8 items-center justify-center rounded-full border border-[#00E6FF] bg-[#0a0a12] text-[#00E6FF] shadow-[0_0_16px_rgba(0,230,255,0.6)] transition hover:bg-[#00E6FF] hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00E6FF]"
        >
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>
      </div>

      <button
        aria-label="Go Live"
        className={cn("mt-2 flex items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-lg transition hover:scale-[1.02] active:scale-95", collapsed ? "h-10 w-10 p-0" : "px-4 py-3")}
        style={{
          background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})`,
          boxShadow: `0 8px 32px ${PURPLE_GLOW}`,
        }}
      >
        <Radio className="h-4 w-4 animate-pulse" />
        {!collapsed && "Go Live"}
      </button>

      <nav className="mt-4 flex flex-col gap-1">
        {NAV.map((item) => {
          const active = pathname === item.to;
          const badge = badgeFor(item.label) ?? item.badge;
          return (
            <Link
              key={item.label}
              to={item.to}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cn(
                "group relative flex items-center rounded-lg py-2.5 text-sm transition",
                collapsed ? "justify-center px-2.5" : "justify-between px-3",
                active
                  ? "bg-white/5 text-white"
                  : "text-white/60 hover:bg-white/5 hover:text-white"
              )}
            >
              <span className="flex items-center gap-3">
                <item.icon className="h-4 w-4" style={active ? { color: PURPLE } : undefined} />
                {!collapsed && item.label}
              </span>
              {badge && collapsed ? (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full" style={{ background: PURPLE }} />
              ) : badge ? (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                  style={{ background: PURPLE }}
                >
                  {badge > 99 ? "99+" : badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {!collapsed && <>
      <div className="mt-auto rounded-xl border border-white/5 bg-white/[0.02] p-4">
        <div className="mb-2 flex items-center gap-2">
          <Crown className="h-4 w-4" style={{ color: PURPLE }} />
          <span className="text-sm font-bold text-white">Tunevio PRO</span>
        </div>
        <p className="mb-3 text-xs text-white/50">Upgrade to unlock more tools and features.</p>
        <button
          className="w-full rounded-lg py-2 text-xs font-semibold text-white transition hover:opacity-90"
          style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }}
        >
          Upgrade Now
        </button>
      </div>

      <div className="flex items-center gap-2 px-2 pt-2 text-[10px] text-white/30">
        Powered by <span className="font-bold text-white/70">Tunevio</span>
      </div>
      </>}
    </aside>
  );
}

/* ---------- Video tile ---------- */
function VideoTile({ label, name, handle, gradient, image }: { label: string; name: string; handle: string; gradient: string; image?: string }) {
  return (
    <div className="stage-tile-glow relative aspect-video rounded-2xl p-[2px]">
      <div className="relative h-full w-full overflow-hidden rounded-[14px] bg-[#0d0d18]">
      {image ? (
        <img src={image} alt={name} className="absolute inset-0 h-full w-full object-cover" loading="lazy" width={1024} height={1024} />
      ) : (
        <div className="absolute inset-0" style={{ background: gradient }} />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
      <div className="absolute left-3 top-3">
        <span className="rounded-md bg-black/60 px-2 py-1 text-[10px] font-bold tracking-widest text-white backdrop-blur">
          {label}
        </span>
      </div>
      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
        <div className="flex items-center gap-2 rounded-xl bg-black/50 px-3 py-2 backdrop-blur">
          <div
            className="h-8 w-8 rounded-full"
            style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }}
          />
          <div>
            <div className="flex items-center gap-1 text-sm font-bold text-white">
              {name} <CheckCircle2 className="h-3 w-3" style={{ color: BLUE }} />
            </div>
            <div className="text-[10px] text-white/60">{handle}</div>
          </div>
        </div>
        <div className="flex items-end gap-0.5">
          {[3, 5, 7, 9, 6].map((h, i) => (
            <div
              key={i}
              className="w-1 rounded-full"
              style={{ height: `${h * 3}px`, background: `linear-gradient(to top, ${PURPLE}, ${BLUE})` }}
            />
          ))}
        </div>
      </div>
      </div>
    </div>
  );
}

/* ---------- Stream controls ---------- */
function StreamControls() {
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] p-3">
      <div className="mr-2 flex items-center gap-2 px-2">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ background: "#22c55e" }} />
          <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: "#22c55e" }} />
        </span>
        <div className="text-xs">
          <div className="font-semibold text-white">LiveKit</div>
          <div className="text-[10px] text-white/50">Excellent connection</div>
        </div>
      </div>
      <CtrlBtn icon={muted ? MicOff : Mic} label={muted ? "Unmute" : "Mute"} onClick={() => setMuted((v) => !v)} active={muted} />
      <CtrlBtn icon={camOff ? CameraOff : Camera} label={camOff ? "Start Cam" : "Stop Cam"} onClick={() => setCamOff((v) => !v)} active={camOff} />
      <CtrlBtn icon={MonitorUp} label="Share Screen" />
      <CtrlBtn icon={UserPlus} label="Invite Guest" />
      <CtrlBtn icon={Settings} label="Settings" />
      <button
        onClick={() => toast.success("Stream ended")}
        className="ml-auto flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-500"
      >
        <PhoneOff className="h-3.5 w-3.5" />
        End Stream
      </button>
    </div>
  );
}

function CtrlBtn({ icon: Icon, label, onClick, active }: { icon: any; label: string; onClick?: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 rounded-lg border border-white/5 px-3 py-2 text-xs font-medium transition hover:bg-white/5",
        active ? "bg-white/10 text-white" : "text-white/80"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

/* ---------- Join requests / On deck / Invite ---------- */
const JOIN_REQUESTS = [
  { name: "Luna Luv", handle: "@itslunaluv", genre: "R&B / Soul", grad: "linear-gradient(135deg,#B8C2D0,#00E6FF)" },
  { name: "Yung Maze", handle: "@yungmaze_", genre: "Hip Hop / Trap", grad: "linear-gradient(135deg,#0000FF,#001A80)" },
  { name: "Spade Sixx", handle: "@spadesixx", genre: "Hip Hop / Rap", grad: "linear-gradient(135deg,#10b981,#0f766e)" },
];

function JoinRequests() {
  return (
    <Panel title="JOIN REQUESTS" count={3} dismissible>
      <div className="flex flex-col gap-3">
        {JOIN_REQUESTS.map((r) => (
          <div key={r.handle} className="flex items-center gap-3">
            <div className="h-10 w-10 shrink-0 rounded-full" style={{ background: r.grad }} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-sm font-semibold text-white">
                {r.name}
                <CheckCircle2 className="h-3 w-3" style={{ color: BLUE }} />
              </div>
              <div className="truncate text-[10px] text-white/50">
                {r.handle} · 🎵 {r.genre}
              </div>
            </div>
            <button className="rounded-md px-2.5 py-1 text-[11px] font-semibold text-white" style={{ background: PURPLE }}>
              Accept
            </button>
            <button className="rounded-md border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/70 hover:bg-white/5">
              Decline
            </button>
          </div>
        ))}
      </div>
      <button className="mt-3 flex w-full items-center justify-between rounded-lg py-2 text-xs font-medium text-white/70 hover:text-white">
        View all requests <ChevronRight className="h-3 w-3" />
      </button>
    </Panel>
  );
}

function OnDeck() {
  const fallback = [
    { id: "1", artist_name: "Kairo", handle: "@kairo.wav", genre: "Alternative" },
    { id: "2", artist_name: "Jae Moné", handle: "@jaemone.music", genre: "R&B" },
    { id: "3", artist_name: "Treyvon", handle: "@treyvonofficial", genre: "Hip Hop" },
    { id: "4", artist_name: "Dolla Dreamz", handle: "@dolladreamzmusic", genre: "Trap / Rap" },
  ];
  const list = fallback;

  return (
    <Panel title="ON DECK" count={list.length} dismissible>
      <div className="flex flex-col gap-2.5">
        {list.map((a: typeof fallback[number], i: number) => (
          <div key={a.id} className="flex items-center gap-3 rounded-lg px-1">
            <span className="w-4 text-xs font-bold text-white/40">{i + 1}</span>
            <div className="h-9 w-9 shrink-0 rounded-full" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white">{a.artist_name}</div>
              <div className="truncate text-[10px] text-white/50">{a.handle} · 🎵 {a.genre}</div>
            </div>
            <GripVertical className="h-4 w-4 text-white/30" />
          </div>
        ))}
      </div>
      <button className="mt-3 flex w-full items-center justify-between text-xs text-white/70 hover:text-white">
        View full queue <ChevronRight className="h-3 w-3" />
      </button>
    </Panel>
  );
}

function InviteGuest({ streamId }: { streamId?: string | null }) {
  const [copied, setCopied] = useState(false);
  const makeInvite = useServerFn(createStreamInvite);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  useEffect(() => {
    setInviteCode(null);
    if (!streamId) return;
    makeInvite({ data: { streamId } }).then((r) => setInviteCode(r.code)).catch(() => setInviteCode(null));
  }, [streamId]);
  const link = inviteCode ? `${window.location.origin}/invite/${inviteCode}` : "Go live to create an invite link";
  const copy = () => {
    navigator.clipboard.writeText(link);
    setCopied(true);
    toast.success("Invite link copied");
    setTimeout(() => setCopied(false), 2000);
  };
  const shareText = "Join me live on Tunevio";
  const encodedLink = encodeURIComponent(link);
  const encodedText = encodeURIComponent(shareText);
  const openShare = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer,width=600,height=600");
  };
  const shareTargets = [
    {
      Icon: XIcon,
      bg: "#000",
      label: "Share on X",
      onClick: () => openShare(`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedLink}`),
    },
    {
      Icon: Instagram,
      bg: "linear-gradient(135deg,#B8C2D0,#00E6FF)",
      label: "Copy link for Instagram",
      onClick: async () => {
        await navigator.clipboard.writeText(link);
        toast.success("Link copied — paste it into Instagram");
      },
    },
    {
      Icon: MessageCircle,
      bg: "#22c55e",
      label: "Share on WhatsApp",
      onClick: () => openShare(`https://wa.me/?text=${encodedText}%20${encodedLink}`),
    },
    {
      Icon: Facebook,
      bg: "#1877f2",
      label: "Share on Facebook",
      onClick: () => openShare(`https://www.facebook.com/sharer/sharer.php?u=${encodedLink}`),
    },
    {
      Icon: MoreHorizontal,
      bg: "#374151",
      label: "More share options",
      onClick: async () => {
        if (typeof navigator !== "undefined" && (navigator as any).share) {
          try {
            await (navigator as any).share({ title: "Tunevio", text: shareText, url: link });
            return;
          } catch (e: any) {
            if (e?.name === "AbortError") return;
          }
        }
        await navigator.clipboard.writeText(link);
        toast.success("Link copied to clipboard");
      },
    },
  ];
  return (
    <Panel title="INVITE GUEST">
      <p className="mb-3 text-xs text-white/60">Invite an artist to join your stream. Share the link below.</p>
      <div className="mb-3 flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 p-1.5">
        <span className="flex-1 truncate px-2 text-[11px] text-white/80">{link}</span>
        <button onClick={copy} className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20">
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="mb-3 text-[11px] text-white/50">Share via</div>
      <div className="mb-4 flex gap-2">
        {shareTargets.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={s.onClick}
            aria-label={s.label}
            title={s.label}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:opacity-90 hover:scale-105"
            style={{ background: s.bg }}
          >
            <s.Icon className="h-4 w-4" />
          </button>
        ))}
      </div>
      <div className="mb-1 text-[11px] text-white/50">Add via Email</div>
      <div className="flex gap-2">
        <input
          type="email"
          placeholder="artist@email.com"
          className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-white/30 focus:outline-none"
        />
        <button
          onClick={() => toast.success("Invite sent")}
          className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white"
          style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }}
        >
          <Send className="h-3 w-3" /> Send Invite
        </button>
      </div>
    </Panel>
  );
}

function Panel({ title, count, dismissible, children }: { title: string; count?: number; dismissible?: boolean; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/5 bg-[#0d0d18] p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tracking-widest text-white">{title}</span>
          {count !== undefined && (
            <span className="rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ background: PURPLE }}>
              {count}
            </span>
          )}
        </div>
        {dismissible && <XIcon className="h-3.5 w-3.5 cursor-pointer text-white/40 hover:text-white" />}
      </div>
      {children}
    </div>
  );
}

/* ---------- Chat ---------- */
const CHAT_SEED = [
  { name: "BeatKing", verified: true, msg: "This is 🔥🔥🔥", time: "now", likes: 12 },
  { name: "Nina Strings", msg: "Love the vibe! JXHNNY coming with that real talk 💯", time: "now", likes: 0 },
  { name: "ProdByTee", verified: true, msg: "The beat selection is crazy!", time: "now", likes: 7 },
  { name: "Lyrik_Lee", msg: "He needs to drop this one ASAP!!! 🚀", time: "now", likes: 0 },
  { name: "QueenVee", tip: 20, msg: "Keep shining king! Tunevio showing real love! 💜", time: "now", isTip: true },
  { name: "JXHNNY RICH", artist: true, msg: "Appreciate y'all! Means everything 🙏💯", time: "now", likes: 15 },
];

function ChatPanel() {
  const [msg, setMsg] = useState("");
  const [chat, setChat] = useState(CHAT_SEED);
  const send = () => {
    if (!msg.trim()) return;
    setChat((c) => [...c, { name: "You", msg, time: "now", likes: 0 }]);
    setMsg("");
  };
  return (
    <aside className="flex w-full flex-col overflow-hidden rounded-2xl border border-white/5 bg-[#0d0d18] lg:w-[320px]">
      <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
        <span className="text-xs font-bold tracking-widest text-white">LIVE CHAT</span>
        <div className="flex items-center gap-2 text-[11px] text-white/60">
          <Users className="h-3 w-3" /> 1.2K
        </div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {chat.map((c, i) => (
          <div
            key={i}
            className={cn(
              "flex gap-2 rounded-lg p-2",
              c.isTip && "border border-purple-500/30 bg-purple-500/10"
            )}
          >
            <div className="h-7 w-7 shrink-0 rounded-full" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                <span className="font-bold text-white">{c.name}</span>
                {c.verified && <CheckCircle2 className="h-3 w-3" style={{ color: BLUE }} />}
                {c.artist && <span className="rounded bg-purple-500/30 px-1 text-[9px] font-bold text-purple-200">Artist</span>}
                {c.isTip && <span className="text-[10px] text-purple-300">just donated <span className="font-bold">${c.tip}</span></span>}
                <span className="ml-auto text-[10px] text-white/40">{c.time}</span>
              </div>
              <div className="mt-0.5 text-xs text-white/80">{c.msg}</div>
            </div>
            <button className="self-start">
              <Heart className={cn("h-3.5 w-3.5", c.likes ? "fill-pink-500 text-pink-500" : "text-white/30")} />
              {c.likes ? <div className="text-[9px] text-white/60">{c.likes}</div> : null}
            </button>
          </div>
        ))}
      </div>
      <div className="border-t border-white/5 p-3">
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 px-2">
          <input
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Say something..."
            className="flex-1 bg-transparent py-2 text-xs text-white placeholder:text-white/30 focus:outline-none"
          />
          <Smile className="h-4 w-4 text-white/40" />
          <button onClick={send} className="rounded-md p-1.5" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }}>
            <Send className="h-3 w-3 text-white" />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5 text-base">
            {["🔥", "💯", "👏", "🎵", "❤️", "😂"].map((e) => (
              <button key={e} className="rounded-md p-1 hover:bg-white/10">{e}</button>
            ))}
          </div>
          <button
            className="flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold text-white"
            style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }}
          >
            <Sparkles className="h-3 w-3" /> Tip
          </button>
        </div>
      </div>

      {/* Analytics */}
      <div className="border-t border-white/5 p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-bold tracking-widest text-white">STREAM ANALYTICS</span>
          <BarChart3 className="h-3.5 w-3.5 text-white/40" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat icon={Eye} label="Viewers" value="1,245" color={BLUE} />
          <Stat icon={Heart} label="Likes" value="3,482" color="#B8C2D0" />
          <Stat icon={DollarSign} label="Donations" value="$245" color="#22c55e" />
          <Stat icon={Share2} label="Shares" value="127" color={PURPLE} />
          <Stat icon={Circle} label="Stream Time" value="01:23:47" color="#f59e0b" small />
        </div>
        <Sparkline />
      </div>
    </aside>
  );
}

function Stat({ icon: Icon, label, value, color }: { icon: any; label: string; value: string; color: string; small?: boolean }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2">
      <Icon className="mb-1 h-3 w-3" style={{ color }} />
      <div className="text-sm font-bold text-white">{value}</div>
      <div className="text-[9px] text-white/50">{label}</div>
    </div>
  );
}

function Sparkline() {
  const pts = Array.from({ length: 40 }, (_, i) =>
    50 - Math.sin(i / 4) * 15 - (i / 40) * 25
  );
  const d = pts.map((y, i) => `${i === 0 ? "M" : "L"}${(i / 39) * 100},${y}`).join(" ");
  return (
    <div className="mt-3">
      <svg viewBox="0 0 100 60" className="h-16 w-full">
        <defs>
          <linearGradient id="spark" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={PURPLE} stopOpacity="0.6" />
            <stop offset="100%" stopColor={PURPLE} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${d} L100,60 L0,60 Z`} fill="url(#spark)" />
        <path d={d} fill="none" stroke={PURPLE} strokeWidth="1.5" />
      </svg>
      <div className="flex justify-between text-[9px] text-white/40">
        <span>00:00</span><span>00:20</span><span>00:40</span><span>01:00</span><span>01:20</span>
      </div>
    </div>
  );
}

/* ---------- Bottom on-air bar ---------- */
function OnAirBar() {
  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-white/5 bg-[#0a0a12] px-4 py-3 text-xs">
      <span className="flex items-center gap-2 rounded-md bg-red-600 px-2 py-1 font-bold text-white">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> ON AIR
      </span>
      <div>
        <div className="font-bold text-white">Tunevio Live: LIVE ARENA</div>
        <div className="text-[10px] text-white/50">Music Review Podcast</div>
      </div>
      <div className="hidden items-center gap-2 sm:flex">
        <div className="h-8 w-8 rounded-full" style={{ background: `linear-gradient(135deg, ${PURPLE}, ${BLUE})` }} />
        <div>
          <div className="text-[10px] text-white/50">Current Guest</div>
          <div className="font-semibold text-white">JXHNNY RICH</div>
        </div>
      </div>
      <div className="hidden items-center gap-2 md:flex">
        <div className="h-8 w-8 rounded-full" style={{ background: "linear-gradient(135deg,#f59e0b,#ef4444)" }} />
        <div>
          <div className="text-[10px] text-white/50">Next Up</div>
          <div className="font-semibold text-white">Kairo</div>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-4">
        <Meter label="Mic" color="#22c55e" />
        <Meter label="Cam" color="#22c55e" />
        <div className="flex items-center gap-1.5">
          <Wifi className="h-3.5 w-3.5" style={{ color: "#22c55e" }} />
          <div>
            <div className="text-[10px] text-white/50">Network</div>
            <div className="font-semibold text-green-400">Good</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Meter({ label, color }: { label: string; color: string }) {
  return (
    <div>
      <div className="text-[10px] text-white/50">{label}</div>
      <div className="flex items-end gap-0.5">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="w-1 rounded-sm" style={{ height: `${6 + (i % 4) * 2}px`, background: i < 9 ? color : "rgba(255,255,255,0.1)" }} />
        ))}
      </div>
    </div>
  );
}

/* ---------- Main ---------- */
function StreamStudio() {
  const [mode, setModeState] = useState<"review" | "podcast">("review");
  const updateStreamModeFn = useServerFn(updateStreamMode);
  const setMode = async (next: "review" | "podcast") => {
    setModeState(next);
    const target = next === "podcast" ? "stage" : "broadcast";
    setStreamMode(target);
    const sid = stream?.id;
    if (!sid) return;
    try {
      await updateStreamModeFn({ data: { streamId: sid, mode: target } });
      toast.success(next === "podcast" ? "Podcast mode: audio only" : "Music Review mode: video on");
    } catch (e: any) {
      toast.error(e?.message ?? "Couldn't switch mode");
    }
  };
  const auth = useAuth();
  const nav = useNavigate();
  const startFn = useServerFn(startOrResumeStream);
  const endFn = useServerFn(endStream);
  const resumeFn = useServerFn(getMyActiveStream);
  const broadcastFn = useServerFn(broadcastStreamStarted);
  const tokenFn = useServerFn(getLiveKitToken);
  const setDestinationsFn = useServerFn(setStreamDestinations);
  const [audienceTab, setAudienceTab] = useState<"audience" | "hands">("audience");
  const [selectedDestinations, setSelectedDestinations] = useState<StreamPlatformKey[]>([]);
  useEffect(() => { setSelectedDestinations(readSavedDestinations().filter((key) => getPlatform(key)?.supportsBroadcast)); }, []);
  const platformsSectionRef = useRef<HTMLDivElement | null>(null);
  const [stream, setStream] = useState<{ id: string; room_name: string; title: string } | null>(null);
  const [lk, setLk] = useState<{ token: string; wsUrl: string } | null>(null);
  const [going, setGoing] = useState(false);
  const [viewerCount, setViewerCount] = useState(0);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [streamMode, setStreamMode] = useState<"broadcast" | "stage" | "play">("broadcast");
  const [stageLocked, setStageLocked] = useState(false);
  const [streamCategory, setStreamCategory] = useState<string>(LIVE_CATEGORIES[0].id);
  const [streamTitle, setStreamTitle] = useState("Tunevio Live: LIVE ARENA");
  const [streamDescription, setStreamDescription] = useState("");
  const [hostTransferMode, setHostTransferMode] = useState<"co_host" | "transfer">("co_host");
  const { participants, hands } = useStageState(stream?.id ?? null);
  const spotlight = useStudioStreamSpotlight(stream?.id ?? undefined);
  const [thumbOpen, setThumbOpen] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  // Keep thumbnail in sync with the resumed/active stream row.
  useEffect(() => {
    if (!stream?.id) { setThumbUrl(null); return; }
    let cancelled = false;
    supabase.from("streams").select("thumbnail_url").eq("id", stream.id).maybeSingle()
      .then(({ data }) => { if (!cancelled) setThumbUrl((data as any)?.thumbnail_url ?? null); });
    return () => { cancelled = true; };
  }, [stream?.id]);

  // Resolved host identity — brand name takes priority over personal name.
  const [selfIdentity, setSelfIdentity] = useState<{ display_name: string | null; avatar_url: string | null; is_brand: boolean }>({
    display_name: null, avatar_url: null, is_brand: false,
  });
  useEffect(() => {
    if (!auth.user?.id) { setSelfIdentity({ display_name: null, avatar_url: null, is_brand: false }); return; }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("profiles").select(IDENTITY_COLUMNS).eq("id", auth.user!.id).maybeSingle();
      if (cancelled) return;
      const eff = effectiveIdentity(data as any);
      setSelfIdentity({
        display_name: eff.display_name ?? auth.user!.user_metadata?.full_name ?? auth.user!.user_metadata?.name ?? null,
        avatar_url: eff.avatar_url ?? auth.user!.user_metadata?.avatar_url ?? null,
        is_brand: eff.is_brand,
      });
    })();
    return () => { cancelled = true; };
  }, [auth.user?.id]);

  // Keep the host's presence row fresh while the studio tab is open.
  useStagePresence(stream?.id ?? null, auth.user?.id ?? null);

  // Auto-resume an in-progress stream after a page refresh. No notification
  // broadcast is sent on resume — only when starting a new stream.
  useEffect(() => {
    if (!auth.user || stream || lk) return;
    let cancelled = false;
    (async () => {
      try {
        const existing = await resumeFn();
        if (cancelled || !existing) return;
        const t = await tokenFn({ data: { roomName: existing.room_name } });
        if (cancelled) return;
        setStream({ id: existing.id, room_name: existing.room_name, title: existing.title });
        setLk({ token: t.token, wsUrl: t.wsUrl });
        setStartedAt(existing.started_at ?? new Date().toISOString());
        setStreamMode((existing.mode ?? "broadcast") as "broadcast" | "stage" | "play");
        setStageLocked(!!existing.stage_locked);
        setHostTransferMode(((existing as any).host_transfer_mode ?? "co_host") as "co_host" | "transfer");
        if ((existing as any).category) setStreamCategory((existing as any).category);
        if (existing.title) setStreamTitle(existing.title);
        if ((existing as any).description) setStreamDescription((existing as any).description);
        // Re-register stage participant. If ownership was transferred while we
        // were away, preserve the existing role (e.g. co_host) instead of
        // forcing back to host.
        const { data: existingRow } = await supabase
          .from("stage_participants")
          .select("stage_role")
          .eq("stream_id", existing.id)
          .eq("user_id", auth.user!.id)
          .maybeSingle();
        const resumeRole = existingRow?.stage_role
          ?? ((existing as any).host_id === auth.user!.id ? "host" : "co_host");
        await supabase.from("stage_participants").upsert(
          { stream_id: existing.id, user_id: auth.user!.id, stage_role: resumeRole },
          { onConflict: "stream_id,user_id" },
        );
        toast.success("Reconnected to your live stream");
      } catch (e: any) {
        console.warn("Could not auto-resume stream", e?.message);
      }
    })();
    return () => { cancelled = true; };
  }, [auth.user?.id]);

  // Subscribe to stream row to track mode/lock changes
  useEffect(() => {
    if (!stream?.id) return;
    const ch = supabase
      .channel(`stream-row-${stream.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "streams", filter: `id=eq.${stream.id}` },
        (p) => {
          const r = p.new as any;
          setStreamMode((r.mode ?? "broadcast") as "broadcast" | "stage" | "play");
          setStageLocked(!!r.stage_locked);
          setHostTransferMode(((r as any).host_transfer_mode ?? "co_host") as "co_host" | "transfer");
        })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [stream?.id]);

  // Self-heal: if the stream row was ended/deleted out from under us
  // (closed tab last session, ended elsewhere, DB cleanup), clear local
  // state so duration stops ticking and the LIVE badge clears.
  useEffect(() => {
    if (!stream?.id) return;
    let cancelled = false;
    const check = async () => {
      const { data, error } = await supabase
        .from("streams")
        .select("id, ended_at, status")
        .eq("id", stream.id)
        .maybeSingle();
      if (cancelled) return;
      const gone = !error && (!data || data.ended_at !== null || data.status === "ended");
      if (gone) {
        setLk(null);
        setStream(null);
        setStartedAt(null);
        setViewerCount(0);
      }
    };
    void check();
    const id = setInterval(check, 30000);
    return () => { cancelled = true; clearInterval(id); };
  }, [stream?.id]);

  useEffect(() => {
    if (!auth.loading && !auth.isAuthenticated) nav({ to: "/login" });
  }, [auth.loading, auth.isAuthenticated, nav]);

  const goLive = async () => {
    if (going) return;
    setGoing(true);
    try {
      const s = await startFn({ data: { title: streamTitle.trim() || "Tunevio Live: LIVE ARENA", category: streamCategory, description: streamDescription.trim() || undefined } });
      const t = await tokenFn({ data: { roomName: s.room_name } });
      setStream(s);
      setLk({ token: t.token, wsUrl: t.wsUrl });
      setStartedAt(new Date().toISOString());
      // Register host as stage participant
      if (auth.user) {
        await supabase.from("stage_participants").upsert(
          { stream_id: s.id, user_id: auth.user.id, stage_role: "host" },
          { onConflict: "stream_id,user_id" },
        );
      }
      toast.success("You're live");
      // Each selected RTMP destination starts independently; failures never end Tunevio.
      if (selectedDestinations.length > 0) {
        setDestinationsFn({ data: { streamId: s.id, platforms: selectedDestinations } }).catch(
          (err: any) => console.error("save destinations failed", err),
        );
      }
      // Fan-out notifications to all members + artists (non-blocking).
      broadcastFn({ data: { streamId: s.id } })
        .then((r: any) => {
          if (r?.notified) toast.message(`Notified ${r.notified} listeners`);
        })
        .catch((err: any) => console.error("broadcast failed", err));
    } catch (e: any) {
      toast.error(e?.message || "Failed to go live");
    } finally {
      setGoing(false);
    }
  };

  const stop = async () => {
    if (stream) {
      try { await endFn({ data: { streamId: stream.id } }); } catch {}
    }
    setLk(null);
    setStream(null);
    setStartedAt(null);
    setViewerCount(0);
    toast.success("Stream ended");
  };

  const copyInvite = () => {
    if (!stream) return toast.error("Go live first");
    const url = `${window.location.origin}/stream/${stream.room_name}`;
    navigator.clipboard.writeText(url);
    toast.success("Invite link copied");
  };

  if (auth.loading) return <div className="min-h-screen bg-[#050509]" />;

  return (
    <div className="studio-controls min-h-screen min-w-0 bg-background text-foreground" style={{ fontFamily: "'Barlow', system-ui, sans-serif" }}>
      <MediaEngineProvider>
      <SiteHeader />
      <div className="flex min-h-screen min-w-0">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col">
          <StudioLayoutProvider isAdmin={auth.roles.includes("admin")} defs={STUDIO_BLOCKS}>
          <div className="studio-three-col grid min-w-0 flex-1 grid-cols-1 items-start gap-4 overflow-y-auto p-3 sm:p-4">
            {/* Left column — setup console + host tools */}
            <div className="flex min-w-0 flex-col gap-3">
              {/* Essential setup controls stay visible above customizable blocks. */}
              <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/70 px-3 py-3 backdrop-blur sm:px-4 shadow-[0_0_40px_-20px_rgba(0,230,255,0.45)]">

                <div className="flex min-w-0 flex-wrap items-center gap-3">
                  <div className={cn(
                    "flex items-center gap-2 rounded-full px-3 py-1 border",
                    lk ? "bg-[#00E6FF]/10 border-[#00E6FF]/40" : "bg-zinc-900 border-zinc-800",
                  )}>
                    <span className={cn("h-2 w-2 rounded-full", lk ? "bg-[#00E6FF] animate-pulse" : "bg-zinc-600")} />
                    <span className="text-base tracking-[0.2em]" style={{ fontFamily: "'Bebas Neue', sans-serif", color: lk ? "#00E6FF" : "#a1a1aa" }}>
                      {lk ? "LIVE" : "OFFLINE"}
                    </span>
                  </div>
                  <div className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-white">
                    <span className="min-w-0 break-words">{stream?.title || "Tunevio Live: LIVE ARENA"}</span>
                    <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: "#00E6FF" }} />
                  </div>
                  <div className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto">
                    <Button
                      variant="outline"
                      onClick={() => setMode("review")}
                      aria-pressed={mode === "review"}
                      className={cn(
                        "studio-button gap-1 px-2.5",
                        mode === "review"
                          ? "studio-button-active" : "",
                      )}
                    >
                      <Music2 className="h-3 w-3" /> Music Review
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setMode("podcast")}
                      aria-pressed={mode === "podcast"}
                      className={cn(
                        "studio-button gap-1 px-2.5",
                        mode === "podcast" && "studio-button-active",
                      )}
                    >
                      <Headphones className="h-3 w-3" /> Podcast
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Category</span>
                    {LIVE_CATEGORIES.map((c) => (
                      <Button
                        key={c.id}
                        variant="outline"
                        onClick={() => setStreamCategory(c.id)}
                        aria-pressed={streamCategory === c.id}
                        disabled={!!lk}
                        title={lk ? "Category is set when you go live" : c.label}
                        className={cn(
                          "studio-button px-2.5",
                          streamCategory === c.id && "studio-button-active",
                        )}
                      >
                        {c.label}
                      </Button>
                    ))}
                  </div>
                  <div className="grid w-full gap-2">
                    <div className="grid gap-1">
                      <label htmlFor="stream-title-input" className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Stream title</label>
                      <input
                        id="stream-title-input"
                        value={streamTitle}
                        onChange={(e) => setStreamTitle(e.target.value)}
                        maxLength={120}
                        disabled={!!lk}
                        placeholder="Tunevio Live: LIVE ARENA"
                        title={lk ? "Title is set when you go live" : "Shown everywhere your live appears"}
                        className="w-full rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-[#00E6FF]/50 focus:outline-none disabled:opacity-60"
                      />
                    </div>
                    <div className="grid gap-1">
                      <label htmlFor="stream-description-input" className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Description</label>
                      <textarea
                        id="stream-description-input"
                        value={streamDescription}
                        onChange={(e) => setStreamDescription(e.target.value)}
                        maxLength={500}
                        rows={2}
                        disabled={!!lk}
                        placeholder="Tell listeners what this live is about (optional)"
                        title={lk ? "Description is set when you go live" : "Optional description for your live"}
                        className="w-full resize-none rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-[#00E6FF]/50 focus:outline-none disabled:opacity-60"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 items-center gap-2 text-xs sm:flex sm:flex-wrap">
                  {!lk && (
                    <Button
                      variant="outline"
                      onClick={goLive}
                      disabled={going}
                      className="studio-button studio-button-primary col-span-2 gap-1.5 px-3 sm:col-span-1"
                    >
                      <Radio className="h-3.5 w-3.5" /> {going ? "Starting…" : "Go Live"}
                    </Button>
                  )}
                  {lk && (
                    <Button
                      variant="outline"
                      onClick={stop}
                      className="studio-button studio-button-danger col-span-2 gap-1.5 px-3 sm:col-span-1"
                    >
                      <PhoneOff className="h-3.5 w-3.5" /> End Stream
                    </Button>
                  )}
                  <Button variant="outline" onClick={copyInvite} className="studio-button px-3">
                    Share
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setThumbOpen(true)}
                    className="studio-button gap-1.5 px-3"
                    title="Stream thumbnail"
                  >
                    {thumbUrl ? (
                      <StreamThumbnailImage src={thumbUrl} alt="" className="h-4 w-6 rounded-sm object-cover" />
                    ) : (
                      <ImageIcon className="h-3 w-3" />
                    )}
                    Thumbnail
                  </Button>
                  <CustomizeLayoutButton />
                  <Link to="/home" className="studio-button inline-flex items-center justify-center px-3 lg:hidden">
                    Home
                  </Link>
                  <Button variant="outline" className="studio-button w-10 p-0" title="More options" aria-label="More options">
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              {stream?.id && <StreamDestinationStatusList streamId={stream.id} />}

              <StudioColumn className="flex min-w-0 flex-col gap-3">
              <StudioBlock id="promotion" label="Promotion Mode">
              {stream?.id && (

                <div className="flex items-center justify-end gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-[11px] text-zinc-400">
                  <span className="uppercase tracking-widest text-zinc-500 font-bold">Promotion mode</span>
                  <select
                    value={hostTransferMode}
                    onChange={async (e) => {
                      const v = e.target.value as "co_host" | "transfer";
                      setHostTransferMode(v);
                      try {
                        await setHostTransferModeFn({ data: { streamId: stream.id, mode: v } });
                        toast.success(v === "transfer" ? "Ownership transfer enabled" : "Co-host mode enabled");
                      } catch (err: any) { toast.error(err?.message ?? "Failed"); }
                    }}
                    className="rounded-md border border-zinc-800 bg-black px-2 py-1 text-white/80"
                  >
                    <option value="co_host">Co-Host (host stays)</option>
                    <option value="transfer">Transfer Ownership</option>
                  </select>
                </div>
              )}
              </StudioBlock>
              {/* Invite link */}
              <StudioBlock id="invite" label="Invite Guest">
              <InviteGuest streamId={stream?.id} />
              </StudioBlock>
              <StudioBlock id="challenges" label="Artist Challenges">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
                <ArtistChallengesPanel streamId={stream?.id} hostId={auth.user?.id} roomName={stream?.room_name} />
              </div>
              </StudioBlock>
              </StudioColumn>
            </div>

            {/* Center column — production + stage */}
            <div className="flex min-w-0 flex-col gap-3">
              <StudioColumn className="flex min-w-0 flex-col gap-3">
              {/* Unified Live Production Dashboard — single MediaEngine.
                  Stage and Broadcast are independent source toggles. */}
              <StudioBlock id="production" label="Live Production Dashboard">
              <LiveProductionDashboard
                participants={participants.map((p) => ({
                  id: p.user_id,
                  name: p.display_name ?? "Guest",
                  avatar: p.avatar_url,
                }))}
                onInvite={copyInvite}
                onEndBroadcast={stop}
              />
              </StudioBlock>


              <StreamThumbnailDialog
                open={thumbOpen}
                onOpenChange={setThumbOpen}
                streamId={stream?.id ?? null}
                currentUrl={thumbUrl}
                onSaved={(u) => setThumbUrl(u)}
              />


              {/* SINGLE persistent LiveKit room. `streamMode` only swaps the
                  inner UI — the LiveKitRoom (mic publish + audio subscriptions)
                  stays mounted across mode toggles, so the microphone never
                  disconnects and we never trigger a reconnect storm / 429. */}
              <StudioBlock id="liveroom" label="Live Room / Stage">
              <>

                {!lk && (
                  <div className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-black/40 p-3 text-xs text-zinc-400">
                        Ready when you are —
                        <Button
                          variant="outline"
                          onClick={goLive}
                          disabled={going}
                          className="studio-button studio-button-primary px-3"
                        >
                          {going ? "Starting…" : "Go Live"}
                        </Button>
                      </div>
                    </div>
                    <StreamDestinationSelector
                      selected={selectedDestinations}
                      onChange={(next) => {
                        setSelectedDestinations(next);
                        writeSavedDestinations(next);
                      }}
                      onWantsConnect={() => nav({ to: "/settings/connected-apps" })}
                    />
                  </div>
                )}

                {lk && stream?.id && auth.user && (
                  <StageAudioShell
                    token={lk.token}
                    serverUrl={lk.wsUrl}
                    streamId={stream.id}
                    userId={auth.user.id}
                    isHost
                    onLeave={stop}
                    showHostTools
                  >
                    {/* Camera follows the UI mode WITHOUT touching the mic
                        or the room connection. */}
                    <StudioCameraPublishSync publish={streamMode === "broadcast"} />

                    {streamMode === "broadcast" && (
                      <StudioLiveStageContent
                        onEnd={stop}
                        onInvite={copyInvite}
                        hostImage={hostImg}
                        guestImage={guestImg}
                        onViewerCount={setViewerCount}
                        streamId={stream.id}
                        publish={false /* mic handled by StageAudioShell */}
                        showHostTools
                      />
                    )}

                    {/* Freestyle battle — its own section, kept separate from
                        the stage roster below. Rendered once in every mode so
                        it never remounts (or drops battle video) on mode toggles. */}
                    <StudioBlock id="battle" label="Freestyle Battle">
                      <section aria-label="Freestyle battle" className="rounded-xl border border-cyan-500/25 bg-zinc-950/70 p-3">
                        <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-cyan-300/80">Freestyle Battle — Artist A vs Artist B</div>
                        <PlayArenaView stream={{ id: stream.id, title: stream.title, host_id: auth.user.id }} showChat={false} showLeaderboard={false} />
                      </section>
                    </StudioBlock>

                    {/* Stage roster — host / artist / co-host boxes only. */}
                    <StudioBlock id="stage" label="Stage — Host, Artist & Co-Host">
                      <section aria-label="Stage roster" className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
                        <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Stage — Host, Artist & Co-Host</div>
                        <StudioStageRoom
                          streamId={stream.id}
                          participants={participants}
                          canManage
                          primaryHostId={auth.user.id}
                          hostTransferMode={hostTransferMode}
                          spotlight={spotlight}
                          selfProfile={{ user_id: auth.user.id, display_name: selfIdentity.display_name, avatar_url: selfIdentity.avatar_url }}
                        />
                        {streamMode === "stage" && <StudioAudienceRow participants={participants} />}
                      </section>
                    </StudioBlock>
                  </StageAudioShell>
                )}
              </>
              </StudioBlock>


            </StudioColumn>
            </div>

            {/* Right rail — sticky console */}
            <StudioColumn className="flex min-w-0 flex-col gap-3">
              <StudioBlock id="earnings" label="Live Earnings">
              <>{stream?.id && <div className="space-y-3"><HostEarningsCard streamId={stream.id} /></div>}</>
              </StudioBlock>
              <StudioBlock id="chat" label="Live Chat">
              <LiveChat streamId={stream?.id ?? null} auth={auth} viewerCount={viewerCount} startedAt={startedAt} hostId={auth.user?.id ?? null} status={stream && lk ? "live" : "ended"} />
              </StudioBlock>
              <StudioBlock id="audience" label="Audience">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
                <div className="mb-3 flex flex-wrap gap-1" role="tablist">
                  {([["audience","Audience"],["hands",`Raise Hand${hands.length ? ` (${hands.length})` : ""}`]] as const).map(([k,l]) => (
                    <button key={k} type="button" role="tab" aria-selected={audienceTab===k} onClick={() => setAudienceTab(k)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${audienceTab===k ? "bg-cyan-400 text-black" : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"}`}>{l}</button>
                  ))}
                </div>
                {audienceTab === "audience" && <StudioAudienceRow participants={participants} />}
                {audienceTab === "hands" && <RaiseHandPanel hands={hands} streamId={stream?.id ?? null} />}
              </div>
              </StudioBlock>
            </StudioColumn>
          </div>
          </StudioLayoutProvider>

        </main>
      </div>
      </MediaEngineProvider>
    </div>
  );
}
