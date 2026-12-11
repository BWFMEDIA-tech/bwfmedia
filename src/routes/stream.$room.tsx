import { createFileRoute, useParams, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getGuestLiveKitToken, getLiveKitToken } from "@/lib/livekit.functions";
import { getStreamByRoom, endStream } from "@/lib/streams.functions";
import { LiveStage } from "@/components/stream/LiveStage";
import { RaiseHandButton } from "@/components/stream/RaiseHandButton";
import { LiveChat } from "@/components/stream/LiveChat";
import { RaiseHandPanel } from "@/components/stream/RaiseHandPanel";
import { BackstageQueue } from "@/components/stream/BackstageQueue";
import { GreenRoom } from "@/components/stream/GreenRoom";
import { Copy, Check } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useStageState, type StageParticipant } from "@/lib/useStageState";
import { AudienceRow } from "@/components/stream/StageRoom";
import { StageRoom } from "@/components/stream/StageRoom";
import { StageAudioShell } from "@/components/stream/StageAudioShell";
import { InCrowdBanner } from "@/components/stream/InCrowdBanner";
import { useStagePresence } from "@/lib/use-stage-presence";
import { PlayArenaView } from "@/routes/play.$room";

import joinBgAsset from "@/assets/bwf-join-bg.jpeg.asset.json";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/stream/$room")({
  head: () => ({ meta: [
    { title: "Join Live Stage — Tunevio" },
    { name: "description", content: "Join a Tunevio live stage with its host, artists and audience." },
    { property: "og:title", content: "Join Live Stage — Tunevio" },
    { property: "og:description", content: "Join the live conversation on Tunevio." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: GuestPage,
});

function GuestPage() {
  const { room } = useParams({ from: "/stream/$room" });
  const tokenFn = useServerFn(getGuestLiveKitToken);
  const authTokenFn = useServerFn(getLiveKitToken);
  const streamFn = useServerFn(getStreamByRoom);
  const auth = useAuth();
  const [name, setName] = useState("");
  const [lk, setLk] = useState<{ token: string; wsUrl: string } | null>(null);
  const [joining, setJoining] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [streamId, setStreamId] = useState<string | null>(null);
  const [streamMode, setStreamMode] = useState<"broadcast" | "stage" | "play">("broadcast");
  const [streamMeta, setStreamMeta] = useState<{ title: string; host_id: string; started_at: string | null; status: string | null } | null>(null);
  const [viewerCount, setViewerCount] = useState<number>(0);
  const { participants, hands, queue } = useStageState(lk ? streamId : null);

  // Heartbeat presence only after the listener actually joins LiveKit; avoids
  // ghost stage rows that show as “Reconnecting…” before the guest connects.
  useStagePresence(lk ? streamId : null, auth.user?.id ?? null);

  const myStageRole = auth.user
    ? participants.find((p) => p.user_id === auth.user?.id)?.stage_role ?? "listener"
    : "listener";
  const isOwner = !!auth.user && auth.user.id === streamMeta?.host_id;
  const isHostLike = isOwner || myStageRole === "host" || myStageRole === "co_host";
  const inCrowd = !isHostLike && myStageRole !== "speaker";

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    const refresh = () => streamFn({ data: { roomName: room } })
      .then((s: any) => {
        if (cancelled) return;
        setStreamId(s?.id ?? null);
        if (s?.mode) setStreamMode(s.mode as "broadcast" | "stage" | "play");
        setStreamMeta(s?.id ? { title: s.title ?? "", host_id: s.host_id, started_at: s.started_at ?? null, status: s.status ?? null } : null);
        if (s?.status !== "live") setLk(null);
        setLoaded(true);
      })
      .catch(() => { if (!cancelled) { setLoaded(true); setStreamMeta(null); setLk(null); } });
    void refresh();
    const poll = setInterval(refresh, 10_000);
    const ch = supabase.channel(`stream-status-${room}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "streams", filter: `room_name=eq.${room}` }, refresh)
      .subscribe();
    return () => { cancelled = true; clearInterval(poll); void supabase.removeChannel(ch); };
  }, [room]);

  // Track host-side mode/lock changes
  useEffect(() => {
    if (!streamId) return;
    const ch = supabase
      .channel(`stream-mode-${streamId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "streams", filter: `id=eq.${streamId}` },
        (p) => {
          const r = p.new as any;
          // Guard: only update when the value actually changes. Without this,
          // any unrelated UPDATE on the streams row (e.g. viewer_count tick)
          // would call setStreamMode with the same value and force the entire
          // LiveKit subtree to remount on the next render, kicking guests
          // back to the audience.
          const nextMode = (r.mode ?? "broadcast") as "broadcast" | "stage" | "play";
          setStreamMode((prev) => (prev === nextMode ? prev : nextMode));
          if (typeof r.viewer_count === "number") {
            setViewerCount((prev) => (prev === r.viewer_count ? prev : r.viewer_count));
          }
        },
      )
      .subscribe();
    supabase.from("streams").select("viewer_count").eq("id", streamId).maybeSingle()
      .then(({ data }) => { if (data && typeof (data as any).viewer_count === "number") setViewerCount((data as any).viewer_count); });
    return () => { supabase.removeChannel(ch); };
  }, [streamId]);

  // Register presence on join. Preserve any existing stage_role (host/speaker/
  // green_room) — only insert as listener if there's no row yet. Do NOT delete
  // on unload: the cron cleanup removes rows after 2 minutes of inactivity, so
  // refreshes keep guest status intact without re-approval.
  useEffect(() => {
    if (!lk || !streamId || !auth.user || streamMeta?.status !== "live") return;
    const uid = auth.user.id;
    (async () => {
      const { data: existing } = await supabase
        .from("stage_participants")
        .select("stage_role")
        .eq("stream_id", streamId)
        .eq("user_id", uid)
        .maybeSingle();
      if (!existing) {
        await supabase
          .from("stage_participants")
          .insert({ stream_id: streamId, user_id: uid, stage_role: "listener" });
      }
    })();
  }, [lk, streamId, auth.user?.id, streamMeta?.status]);

  // Auto-join: a signed-in member landing on a live stream connects straight
  // away as a listener — Join Stage must open the stage, not a second form.
  // Guests still enter a name. If the auto-join fails, the join form stays
  // available as a manual fallback.
  const [autoJoinFailed, setAutoJoinFailed] = useState(false);
  useEffect(() => {
    if (lk || !streamId || !auth.user || streamMeta?.status !== "live") return;
    const uid = auth.user.id;
    let cancelled = false;
    (async () => {
      try {
        const { data: existing } = await supabase
          .from("stage_participants")
          .select("stage_role")
          .eq("stream_id", streamId)
          .eq("user_id", uid)
          .maybeSingle();
        const t = await authTokenFn({ data: { roomName: room } });
        if (cancelled) return;
        setLk({ token: t.token, wsUrl: t.wsUrl });
        if (existing) toast.success("Reconnected to the stream");
      } catch (e: any) {
        console.warn("Auto-join failed", e?.message);
        if (!cancelled) setAutoJoinFailed(true);
      }
    })();
    return () => { cancelled = true; };
  }, [streamId, auth.user?.id, streamMeta?.status]);

  const join = async () => {
    if ((!auth.user && !name.trim()) || streamMeta?.status !== "live") return;
    setJoining(true);
    try {
      const t = auth.user
        ? await authTokenFn({ data: { roomName: room } })
        : await tokenFn({ data: { roomName: room, displayName: name.trim() } });
      setLk({ token: t.token, wsUrl: t.wsUrl });
    } catch (e: any) {
      toast.error(e?.message || "Failed to join");
    } finally { setJoining(false); }
  };

  if (!loaded) return <div className="min-h-screen grid place-items-center bg-background text-muted-foreground">Loading stage…</div>;

  if (streamMeta?.status !== "live") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050509] p-6 text-white">
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d18] p-6 text-center">
          <h1 className="mb-1 text-2xl font-bold">{streamMeta?.status === "ended" ? "This stream has ended" : "This stage is offline"}</h1>
          <p className="mb-4 text-sm text-muted-foreground">{streamMeta?.title || "Waiting for a live stage."}</p>
          <Button asChild className="w-full"><Link to="/live">See who's live</Link></Button>
        </div>
      </div>
    );
  }

  if (!lk) {
    // Signed-in members auto-join; show a connecting state instead of a form.
    if (auth.user && !autoJoinFailed) {
      return (
        <div className="min-h-screen grid place-items-center bg-[#050509] text-white">
          <div className="flex items-center gap-3 text-xs uppercase tracking-[0.3em] text-white/40">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" /> Joining the stage…
          </div>
        </div>
      );
    }
    return (
      <div
        className="min-h-screen bg-[#050509] text-white flex items-center justify-center p-6 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${joinBgAsset.url})` }}
      >
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d18]/85 backdrop-blur-md p-6 shadow-2xl">
          <h1 className="text-2xl font-bold mb-1">Join the stream</h1>
          <p className="text-sm text-white/60 mb-4">Room: <span className="text-white">{room}</span></p>
          {autoJoinFailed && <p role="alert" className="mb-3 text-sm text-destructive">Couldn't connect automatically — try again.</p>}
          {!auth.user && <input aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm mb-3" />}
          <Button onClick={join} disabled={joining || (!auth.user && !name.trim())} className="w-full">
            {joining ? "Joining…" : isOwner ? "Join as host" : "Join Live"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050509] text-white p-4">
      <div className="mx-auto max-w-7xl grid gap-4 lg:grid-cols-[1fr_340px] lg:items-start">
        <div className="flex flex-col gap-4 min-w-0">
          {streamMode === "stage" && streamId && auth.user ? (
            <StageAudioShell
              token={lk.token}
              serverUrl={lk.wsUrl}
              streamId={streamId}
              userId={auth.user.id}
              isHost={isOwner}
              onLeave={() => setLk(null)}
              showHostTools={isHostLike}
              autoConnect
              arenaAudio
              hideSelfMicRow
            >
              <StageRoom
                streamId={streamId}
                participants={participants as StageParticipant[]}
                canManage={isHostLike}
              />
              {inCrowd && (
                <InCrowdBanner streamId={streamId} auth={auth} mode="stage" />
              )}
              {!inCrowd && (
                <div className="flex justify-center">
                  <RaiseHandButton streamId={streamId} auth={auth} />
                </div>
              )}
              <AudienceRow participants={participants as StageParticipant[]} />
              {isHostLike && <HostControls streamId={streamId} hands={hands} queue={queue} participants={participants as StageParticipant[]} room={room} onEnded={() => setLk(null)} />}
              {streamMeta && (
                <PlayArenaView
                  stream={{ id: streamId, title: streamMeta.title, host_id: streamMeta.host_id }}
                  showChat={false}
                />
              )}
            </StageAudioShell>
          ) : (
            <>
              <LiveStage token={lk.token} serverUrl={lk.wsUrl} onEnd={() => setLk(null)} onInvite={() => {}} publish={!inCrowd} streamId={streamId ?? undefined} showHostTools={isHostLike} arenaAudio raiseHandAuth={auth} />
              {streamId && (
                <StageRoom
                  streamId={streamId}
                  participants={participants as StageParticipant[]}
                  canManage={isHostLike}
                />
              )}
              {streamId && inCrowd && (
                <InCrowdBanner streamId={streamId} auth={auth} mode="broadcast" />
              )}
              {streamId && !inCrowd && isHostLike && (
                <div className="flex justify-center">
                  <RaiseHandButton streamId={streamId} auth={auth} />
                </div>
              )}
              <AudienceRow participants={participants as StageParticipant[]} />
              {streamId && isHostLike && (
                <HostControls
                  streamId={streamId}
                  hands={hands}
                  queue={queue}
                  participants={participants as StageParticipant[]}
                  room={room}
                  onEnded={() => setLk(null)}
                />
              )}
              {streamId && streamMeta && (
                <PlayArenaView
                  stream={{ id: streamId, title: streamMeta.title, host_id: streamMeta.host_id }}
                  showChat={false}
                />
              )}
            </>
          )}
        </div>
        <div className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          {streamId && (
            <LiveChat
              streamId={streamId}
              auth={auth}
              viewerCount={viewerCount}
              startedAt={streamMeta?.started_at ?? null}
              hostId={streamMeta?.host_id ?? null}
              status={streamMeta?.status ?? null}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function HostControls({
  streamId,
  hands,
  queue,
  participants,
  room,
  onEnded,
}: {
  streamId: string;
  hands: any[];
  queue: any[];
  participants: StageParticipant[];
  room: string;
  onEnded?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const endFn = useServerFn(endStream);
  const [ending, setEnding] = useState(false);
  const endLive = async () => {
    if (!confirm("End the live stream for everyone?")) return;
    setEnding(true);
    try {
      await endFn({ data: { streamId } });
      toast.success("Stream ended");
      onEnded?.();
    } catch (e: any) {
      toast.error(e?.message || "Failed to end stream");
    } finally {
      setEnding(false);
    }
  };
  const link = typeof window !== "undefined"
    ? `${window.location.origin}/invite/${room}`
    : `/invite/${room}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Invite link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy link");
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <RaiseHandPanel hands={hands} streamId={streamId} />
        <BackstageQueue streamId={streamId} queue={queue} canManage />
        <GreenRoom streamId={streamId} participants={participants} />
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/60">Invite Guest</div>
        <p className="mb-3 text-xs text-white/60">Invite an artist to join your stream. Share the link below.</p>
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/40 p-1.5">
          <span className="flex-1 truncate px-2 text-[11px] text-white/80">{link}</span>
          <button onClick={copy} className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20">
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <button
        onClick={endLive}
        disabled={ending}
        className="self-start rounded-lg bg-gradient-to-r from-rose-500 to-red-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-red-900/30 hover:opacity-90 disabled:opacity-50"
      >
        {ending ? "Ending…" : "End Live Stream"}
      </button>
    </div>
  );
}
