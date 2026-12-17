import { CAMERA_BUSY_MESSAGE, enableCameraWithFallback, isCameraBusyError } from "@/lib/camera-start";
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useMaybeRoomContext, useTracks, useParticipants, VideoTrack, useLocalParticipant } from '@livekit/components-react';
import { RoomEvent, Track } from 'livekit-client';
import { TrackSource } from '@livekit/protocol';
import { Camera, CameraOff, MicOff, Eye, ThumbsUp, Trophy, Radio, User, Swords, ChevronRight, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SignedImg } from '@/components/ui/signed-img';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { freestylePlacement } from '@/lib/freestyle-placement';
import { freestyleRemainingSeconds } from '@/lib/freestyle-timer';
import { subscribeFreestyleCameras } from '@/lib/freestyle-video';
import { assignedFreestyleSide, currentFreestyleMatchup } from '@/lib/freestyle-join';
import { StageAudioShell } from '@/components/stream/StageAudioShell';
import { SelfMicrophoneButton } from '@/components/stream/SelfMicrophoneButton';
import { useAuth } from '@/lib/auth-context';
import { getLiveKitToken, syncMyStagePublishing } from '@/lib/livekit.functions';
import { requestStagePublishing } from '@/lib/stage-publishing';
import { getFreestyleState, startFreestyle, voteFreestyle, endFreestyle, cancelFreestyle, getFreestyleQueue, prepareFreestyle } from '@/lib/freestyle.functions';
import { FreestyleQueue } from './FreestyleQueue';
import { confirmedFreestyleMatchups } from '@/lib/confirmed-freestyle';
import { supabase } from '@/integrations/supabase/client';

export interface FreestyleBattleProps { streamId: string; hostId: string; room?: string; participants: { user_id: string; display_name: string | null; stage_role?: string | null }[] }

export function FreestyleBattle(props: FreestyleBattleProps) {
  const existingRoom = useMaybeRoomContext();
  const auth = useAuth();
  const tokenFn = useServerFn(getLiveKitToken);
  const [connection, setConnection] = useState<{ token: string; wsUrl: string } | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [placementId, setPlacementId] = useState('');
  const contentProps = { ...props, placementId, onPlace: setPlacementId };
  const join = async () => {
    if (!props.room) return;
    setJoining(true); setJoinError('');
    try {
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Connection timed out. Please try again.')), 15000));
      setConnection(await Promise.race([tokenFn({ data: { roomName: props.room } }), timeout]));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not join live video';
      setJoinError(msg === 'Stream is not live' ? 'The host has not started this live room yet. Try again once they go live.' : msg);
    }
    finally { setJoining(false); }
  };
  // Connect signed-in visitors automatically so Artist A/B video shows on every device.
  const [autoTried, setAutoTried] = useState(false);
  useEffect(() => {
    if (existingRoom || connection || autoTried || !props.room || !auth.user) return;
    setAutoTried(true); void join();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingRoom, connection, autoTried, props.room, auth.user?.id]);
  if (existingRoom) return <FreestyleContent {...contentProps} />;
  if (connection && auth.user) return <StageAudioShell token={connection.token} serverUrl={connection.wsUrl} streamId={props.streamId} userId={auth.user.id} isHost={auth.user.id === props.hostId} showHostTools={false} autoConnect arenaAudio onLeave={() => setConnection(null)}><FreestyleContent {...contentProps} /></StageAudioShell>;
  return <>
    <FreestyleContent {...contentProps} />
    <div className="mt-4 flex justify-center">
      <Button disabled={joining || !props.room || !auth.user} onClick={() => void join()}><Radio />{joining ? 'Connecting…' : joinError ? 'Retry joining' : auth.user ? 'Join live video' : 'Sign in to watch and vote'}</Button>
    </div>
    {!props.room && <p className="mt-2 text-center text-sm text-muted-foreground">The battle video room isn't open yet.</p>}
    {joinError && <p role="alert" className="mt-2 text-center text-sm text-destructive">{joinError}</p>}
  </>;
}

interface FreestyleContentProps extends FreestyleBattleProps { placementId: string; onPlace: (id: string) => void }

function FreestyleContent({ streamId, hostId, placementId, onPlace }: FreestyleContentProps) {
  const auth = useAuth();
  const room = useMaybeRoomContext();
  const queryClient = useQueryClient();
  const read = useServerFn(getFreestyleState);
  const start = useServerFn(startFreestyle);
  const vote = useServerFn(voteFreestyle);
  const end = useServerFn(endFreestyle);
  const cancel = useServerFn(cancelFreestyle);
  const queueRead = useServerFn(getFreestyleQueue);
  const prepare = useServerFn(prepareFreestyle);
  const queue = useQuery({ queryKey: ['freestyle-queue', auth.user?.id], queryFn: () => queueRead(), enabled: !!auth.user, refetchInterval: 2000 });
  const key = ['freestyle', streamId, auth.user?.id];
  const state = useQuery({ queryKey: key, queryFn: () => read({ data: { streamId } }), enabled: !!auth.user, refetchInterval: 5000 });
  const battle = state.data?.battle;
  const [now, setNow] = useState(0);
  const [clockOffset, setClockOffset] = useState(0);
  useEffect(() => { if (state.data) setClockOffset(state.data.serverTime - Date.now()); }, [state.data]);
  const sharedMatchup = currentFreestyleMatchup(queue.data?.challenges ?? [], streamId);
  const placement = freestylePlacement(queue.data?.challenges ?? [], sharedMatchup?.id ?? placementId, streamId);
  const artistA = placement?.artistA ?? '';
  const artistB = placement?.artistB ?? '';
  const [duration, setDuration] = useState(180);
  const [busy, setBusy] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const filledSlots = confirmedFreestyleMatchups(queue.data?.challenges ?? []).length;
  const [optimisticEndsAt, setOptimisticEndsAt] = useState<number | null>(null);
  const isHost = queue.data?.isAdmin || (queue.data?.isHost && auth.user?.id === hostId);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick(); const timer = setInterval(tick, 250); return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!auth.user) return;
    const channel = supabase.channel(`freestyle-${streamId}-${crypto.randomUUID()}`).on('postgres_changes', { event: '*', schema: 'public', table: 'freestyle_battles', filter: `stream_id=eq.${streamId}` }, () => { void queryClient.invalidateQueries({ queryKey: ['freestyle', streamId] }); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [streamId, auth.user?.id, queryClient]);
  const remaining = freestyleRemainingSeconds({ battle, optimisticEndsAt, duration, now, clockOffset });
  useEffect(() => { if (battle?.status === 'live') setOptimisticEndsAt(null); }, [battle?.id, battle?.status]);
  useEffect(() => {
    if (battle?.status === 'live' && remaining === 0) void queryClient.invalidateQueries({ queryKey: ['freestyle', streamId] });
  }, [battle?.id, battle?.status, remaining === 0, streamId, queryClient]);
  const open = battle?.status === 'live' && remaining > 0;
  const selected = state.data?.myVote;
  const artists = state.data?.artists ?? [];
  const action = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try { await fn(); await state.refetch(); return true; }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Please try again'); return false; }
    finally { setBusy(false); }
  };
  const place = async (id: string) => {
    if (!isHost || busy || open) return;
    await action(async () => {
      await prepare({ data: { streamId, challengeId: id } });
      onPlace(id);
      await queryClient.invalidateQueries({ queryKey: ['freestyle-queue'] });
    });
  };
  return <section className="freestyle-arena" aria-label="1v1 Freestyle Battle">
    <header className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:mb-5">
      <div className="min-w-0"><h2 className="freestyle-title text-xl font-black tracking-tight sm:text-3xl"><span>1v1</span> Freestyle Battle</h2><p className="freestyle-status mt-1.5" data-state={battle?.status === 'cancelled' ? 'idle' : open ? 'live' : battle?.status === 'completed' ? 'final' : 'idle'}><span className="freestyle-status-dot" aria-hidden="true" />{battle ? battle.status === 'cancelled' ? 'Battle cancelled' : open ? 'Live freestyle' : battle.status === 'completed' ? 'Final result' : 'Validating final votes…' : optimisticEndsAt ? 'Starting…' : 'Waiting for the host to start'}</p></div>
      <div className="freestyle-timer shrink-0" data-state={open ? (remaining <= 10 ? 'urgent' : 'live') : 'idle'} role="timer" aria-label="Time remaining"><p className="freestyle-timer-label">Time remaining</p><p className="freestyle-timer-value">{String(Math.floor(remaining / 60)).padStart(2, '0')}:{String(remaining % 60).padStart(2, '0')}</p></div>
    </header>
    {state.isError && <p role="alert" className="mb-3 text-sm text-destructive">Could not load the battle. <Button variant="link" onClick={() => void state.refetch()}>Retry</Button></p>}
    {battle?.status === 'completed' && <div className="freestyle-result mb-4"><Trophy className="h-5 w-5 shrink-0 text-primary" />{battle.winner_id ? `${artists.find(p => p.id === battle.winner_id)?.stage_name || artists.find(p => p.id === battle.winner_id)?.display_name || 'Artist'} wins` : 'Draw'} · {battle.votes_a} – {battle.votes_b}</div>}
    <div className="freestyle-grid">
      {(['a', 'b'] as const).map(side => {
        const id = placement && !open ? (side === 'a' ? artistA : artistB) : side === 'a' ? battle?.artist_a_id : battle?.artist_b_id;
        const artist = artists.find(p => p.id === id) ?? queue.data?.profiles.find(p => p.id === id);
        const genres = artist && 'genres' in artist && Array.isArray(artist.genres) ? artist.genres : null;
        const name = artist?.stage_name || artist?.display_name || `Artist ${side.toUpperCase()}`;
        const total = side === 'a' ? battle?.votes_a ?? 0 : battle?.votes_b ?? 0;
        return <div key={side} className="freestyle-side min-w-0" data-side={side}>
          <div className="freestyle-frame">
            {room ? <ArtistCamera artistId={id} name={name} photo={artist?.avatar_url} hostId={hostId} artistA={placement && !open ? artistA : battle?.artist_a_id} artistB={placement && !open ? artistB : battle?.artist_b_id} /> : <div className="freestyle-camera" data-video="false"><span className="freestyle-ring">{artist?.avatar_url ? <SignedImg src={artist.avatar_url} alt={name} className="h-full w-full object-cover" /> : <User aria-hidden="true" />}</span></div>}
            {!room && <div className="freestyle-chip"><span className="freestyle-chip-status"><Radio className="h-3.5 w-3.5 shrink-0" />{id ? 'Join to watch' : 'Waiting'}</span></div>}
            <span className="freestyle-label">Artist {side.toUpperCase()}</span>
            {room && id === auth.user?.id && (open || placement) && <LocalCameraControl streamId={streamId} artistA={open ? battle?.artist_a_id : artistA} artistB={open ? battle?.artist_b_id : artistB} />}
            <div className="freestyle-artist"><div className="min-w-0"><p className="line-clamp-2 break-words text-base font-extrabold leading-tight sm:text-xl">{name}</p><p className="mt-0.5 truncate text-[11px] text-muted-foreground sm:text-xs">{id ? genres?.join(' · ') || artist?.genre || '—' : 'Waiting for artist'}</p></div></div>
            {isHost && !open && <div className="freestyle-place"><Select value={placement ? sharedMatchup?.id ?? placementId : ''} onValueChange={id => void place(id)} disabled={busy}><SelectTrigger className="h-10 min-w-0 px-2.5 text-sm sm:px-3 [&>span]:truncate" aria-label={`Place artist in video box ${side.toUpperCase()}`}><SelectValue placeholder={`Place Artist ${side.toUpperCase()}`} /></SelectTrigger><SelectContent>{(queue.data?.challenges ?? []).filter(c => freestylePlacement([c], c.id, streamId)).map(c => {
              const profile = queue.data?.profiles.find(p => p.id === (side === 'a' ? c.artist_a_id : c.artist_b_id));
              return <SelectItem key={c.id} value={c.id}>Slot {c.slot_number} · {profile?.stage_name || profile?.display_name || 'Artist'}</SelectItem>;
            })}</SelectContent></Select></div>}
            <div className="freestyle-votes">
              <Button className="freestyle-vote h-auto min-h-12 min-w-0 whitespace-normal px-2 py-2 text-sm font-bold leading-tight sm:px-4" disabled={!open || !!selected || busy || !auth.user} onClick={() => { if (battle) void action(() => vote({ data: { battleId: battle.id, choice: side } })); }}><ThumbsUp className="shrink-0" />{selected === side ? 'Vote submitted' : selected ? 'Voting complete' : <span className="text-left leading-tight">Vote for<br />Artist {side.toUpperCase()}</span>}</Button>
              <div className="freestyle-count"><p className="text-lg font-black tabular-nums sm:text-xl" aria-live="polite">{total}</p><p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Votes</p></div>
            </div>
          </div>
        </div>;
      })}
      <div className="freestyle-vs" aria-hidden="true">VS</div>
    </div>
    {battle && (() => { const a = battle.votes_a ?? 0; const b = battle.votes_b ?? 0; const share = a + b > 0 ? Math.round((a / (a + b)) * 100) : 50; return <div className="freestyle-share" data-empty={a + b === 0} role="img" aria-label={`Artist A ${a} votes, Artist B ${b} votes`}><span style={{ width: `${share}%` }} /></div>; })()}
    {!auth.user && <p className="mt-3 text-center text-sm text-muted-foreground">Sign in to watch and vote.</p>}
    <div className="freestyle-queue-wrap">
      <div className="freestyle-queue-bar"><Swords className="h-6 w-6 shrink-0" aria-hidden="true" /><div className="min-w-0 flex-1"><p className="text-sm font-extrabold sm:text-base">Freestyle Battle Queue</p><p className="text-xs text-muted-foreground">{queue.data ? `${filledSlots}/10 · ${10 - filledSlots} available` : '—/10'}</p></div><Button variant="outline" size="sm" className="shrink-0" aria-expanded={queueOpen} aria-controls="freestyle-queue-panel" onClick={() => setQueueOpen(v => !v)}>{queueOpen ? 'Hide Queue' : 'View Queue'}{queueOpen ? <ChevronDown /> : <ChevronRight />}</Button></div>
      <div id="freestyle-queue-panel" hidden={!queueOpen}><FreestyleQueue streamId={streamId} hostId={hostId} onSelect={isHost && !open ? c => void place(c.id) : undefined} /></div>
    </div>
    {isHost && <div className="freestyle-host">
      <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Host controls</p>
      {open ? <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => { if (battle && window.confirm('End this battle and finalize votes?')) void action(() => end({ data: { battleId: battle.id } })); }}>End battle & record result</Button><Button variant="ghost" disabled={busy} onClick={() => { if (battle && window.confirm('Cancel this battle? The slot will be released.')) void action(() => cancel({ data: { battleId: battle.id } })); }}>Cancel battle</Button></div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto_auto]">
        {(['a', 'b'] as const).map(side => <div key={side} className="min-w-0 text-sm"><p className="text-muted-foreground">Artist {side.toUpperCase()}</p><p className="break-words font-bold">{(() => { const p = queue.data?.profiles.find(p => p.id === (side === 'a' ? artistA : artistB)); return p?.stage_name || p?.display_name || 'Select an accepted matchup'; })()}</p></div>)}
        <label className="text-xs text-muted-foreground">Duration<select aria-label="Freestyle duration" className="mt-1 block h-10 w-full rounded-md border border-input bg-background px-2 text-foreground" value={duration} onChange={e => setDuration(Number(e.target.value))}>{[60, 180, 300].map(s => <option key={s} value={s}>{s / 60} min</option>)}</select></label>
        <Button className="self-end" disabled={busy || !artistA || !artistB || artistA === artistB || !room} onClick={() => {
          setOptimisticEndsAt(Date.now() + duration * 1000);
          void action(() => start({ data: { streamId, artistA, artistB, duration } })).then(ok => { if (!ok) setOptimisticEndsAt(null); });
        }}>{busy ? 'Starting…' : 'Start freestyle'}</Button>
      </div>}
    </div>}
  </section>;
}

function ArtistCamera({ artistId, name, photo, hostId, artistA, artistB }: { artistId?: string; name: string; photo?: string | null; hostId: string; artistA?: string; artistB?: string }) {
  const room = useMaybeRoomContext();
  const video = useRef<HTMLVideoElement>(null);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: false }], { onlySubscribed: false });
  const participants = useParticipants();
  const track = tracks.find(t => t.participant.identity === artistId);
  // Battle cameras need their own recovery: the Studio stage can be unmounted
  // or intentionally exclude these artists, especially on a phone.
  useEffect(() => {
    if (!room || !artistId) return;
    const subscribe = () => subscribeFreestyleCameras(room.remoteParticipants.values(), [artistId]);
    subscribe();
    room.on(RoomEvent.TrackPublished, subscribe);
    room.on(RoomEvent.ParticipantConnected, subscribe);
    room.on(RoomEvent.Reconnected, subscribe);
    return () => {
      room.off(RoomEvent.TrackPublished, subscribe);
      room.off(RoomEvent.ParticipantConnected, subscribe);
      room.off(RoomEvent.Reconnected, subscribe);
    };
  }, [room, artistId]);
  useEffect(() => {
    setPlaybackBlocked(false);
    const element = video.current;
    if (!element || !track?.publication?.track || track.publication.isMuted) return;
    let active = true;
    void element.play().catch(() => { if (active) setPlaybackBlocked(true); });
    return () => { active = false; };
  }, [artistId, track?.publication?.track, track?.publication?.isMuted]);
  const live = !!artistId && participants.some(p => p.identity === artistId) && !!track?.publication && !track.publication.isMuted;
  const micTrack = participants.find(p => p.identity === artistId);
  const micMuted = !!micTrack && !micTrack.isMicrophoneEnabled;
  const viewers = new Set(participants.filter(p => ![hostId, artistA, artistB].includes(p.identity) && !p.identity.startsWith('preview_')).map(p => p.identity)).size;
  const hasVideo = !!track?.publication && !track.publication.isMuted;
  return <><div className="freestyle-camera relative" data-video={hasVideo}>
    {track && track.publication && !track.publication.isMuted ? <VideoTrack ref={video} autoPlay playsInline muted manageSubscription={false} aria-label={`${name} live camera`} trackRef={{ participant: track.participant, publication: track.publication, source: Track.Source.Camera }} className="h-full w-full object-cover" onPlaying={() => setPlaybackBlocked(false)} /> : <span className="freestyle-ring">{photo ? <SignedImg src={photo} alt={name} className="h-full w-full object-cover" /> : <User aria-hidden="true" />}</span>}
    {playbackBlocked && <div className="absolute inset-0 grid place-items-center bg-background/60"><Button size="sm" onClick={() => { void video.current?.play().then(() => setPlaybackBlocked(false)).catch(() => toast.error('Video could not start. Tap again or reconnect to the live room.')); }}><Radio />Show video</Button></div>}
    </div>
    <div className="freestyle-chip" data-live={live}><span className="freestyle-chip-status"><Radio className="h-3.5 w-3.5 shrink-0" />{live ? 'LIVE' : artistId && participants.some(p => p.identity === artistId) ? 'Camera off' : artistId ? 'Offline' : 'Waiting'}{micMuted && <><MicOff className="ml-1 h-3 w-3" />Muted</>}</span><span className="freestyle-viewers"><Eye className="h-3.5 w-3.5 shrink-0" />{viewers} {viewers === 1 ? 'viewer' : 'viewers'}</span></div>
  </>;
}

interface LocalCameraControlProps { streamId: string; artistA?: string; artistB?: string }

function LocalCameraControl({ streamId, artistA, artistB }: LocalCameraControlProps) {
  const room = useMaybeRoomContext();
  const syncPublishing = useServerFn(syncMyStagePublishing);
  const { localParticipant, isCameraEnabled, isMicrophoneEnabled } = useLocalParticipant();
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');
  const side = assignedFreestyleSide(localParticipant.identity, artistA, artistB);
  useEffect(() => { setJoined(false); setError(''); }, [artistA, artistB, streamId]);
  if (!side || !room) return null;
  const joinBox = async () => {
    if (joining) return;
    setJoining(true); setError('');
    // Unlock playback in the tap gesture, without publishing an audience microphone.
    void room.startAudio().catch(() => {});
    try {
      if (localParticipant.permissions?.canPublish !== true || (localParticipant.permissions.canPublishSources?.length && !localParticipant.permissions.canPublishSources.includes(TrackSource.CAMERA))) {
        // Speaking rights come from the server's view of the accepted matchup, not from a new pass.
        await requestStagePublishing(room, (roomName) => syncPublishing({ data: { roomName } }));
      }
      if (room.localParticipant.permissions?.canPublish !== true) throw new Error('The host must select your accepted matchup before you can join this box.');
      await enableCameraWithFallback(room.localParticipant);
      const mute = await supabase.from('stage_participants').select('muted_until').eq('stream_id', streamId).eq('user_id', room.localParticipant.identity).maybeSingle();
      if (mute.error) throw new Error('Your camera is connected. Microphone approval could not be checked; please retry.');
      if (!mute.data?.muted_until || Date.parse(mute.data.muted_until) <= Date.now()) await room.localParticipant.setMicrophoneEnabled(true);
      setJoined(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Allow camera and microphone access, then try again.');
    } finally { setJoining(false); }
  };
  return <div className="min-w-0 space-y-2 border-y border-border px-3 py-3">
    {!joined && <><p className="text-center text-sm font-semibold">You’re Artist {side}</p><Button className="h-auto min-h-10 w-full whitespace-normal" disabled={joining} onClick={() => void joinBox()}><Camera className="shrink-0" />{joining ? 'Connecting camera…' : `Join Artist ${side} video box`}</Button></>}
    {joined && <><p role="status" className="text-center text-xs text-muted-foreground">Artist {side} · {isCameraEnabled ? 'Camera live' : 'Camera off'} · {isMicrophoneEnabled ? 'Mic on' : 'Mic muted'}</p><div className="flex flex-wrap justify-center gap-2"><SelfMicrophoneButton /><Button size="sm" variant="outline" onClick={async () => { try { if (isCameraEnabled) await localParticipant.setCameraEnabled(false); else await enableCameraWithFallback(localParticipant); } catch (e) { setError(isCameraBusyError(e) ? CAMERA_BUSY_MESSAGE : 'Allow camera access, then try again.'); } }}>{isCameraEnabled ? <CameraOff /> : <Camera />}{isCameraEnabled ? 'Camera off' : 'Camera on'}</Button></div></>}
    {error && <p role="alert" className="break-words text-center text-sm text-destructive">{error}</p>}
  </div>;
}