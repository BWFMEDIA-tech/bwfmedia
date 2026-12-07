import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const streamInput = z.object({ streamId: z.string().uuid() });
export const getFreestyleState = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => streamInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: initial, error } = await supabase.rpc('get_freestyle_display', { _stream_id: data.streamId }).maybeSingle();
    if (error) throw new Error(error.message);
    if (!initial) return { battle: null, artists: [], myVote: null, serverTime: Date.now() };
    if (initial.status === 'live' && Date.parse(initial.ends_at) <= Date.now()) {
      // Finalizing is server-only; the database only completes battles whose deadline has passed.
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { error: finishError } = await supabaseAdmin.rpc('finalize_freestyle_battle', { _id: initial.id });
      if (finishError) throw new Error(finishError.message);
    }
    const [battleResult, profiles, vote] = await Promise.all([
      supabase.rpc('get_freestyle_display', { _stream_id: data.streamId }).maybeSingle(),
      supabase.from('profiles').select('id,display_name,stage_name,avatar_url,genre,genres').in('id', [initial.artist_a_id, initial.artist_b_id]),
      supabase.from('freestyle_votes').select('choice').eq('battle_id', initial.id).eq('user_id', userId).maybeSingle(),
    ]);
    if (battleResult.error || profiles.error || vote.error) throw new Error('Could not load freestyle battle');
    return { battle: battleResult.data, artists: profiles.data ?? [], myVote: vote.data?.choice ?? null, serverTime: Date.now() };
  });

export const startFreestyle = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => streamInput.extend({ artistA: z.string().uuid(), artistB: z.string().uuid(), duration: z.number().int().min(30).max(900) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: stream, error: streamError } = await context.supabase.from('streams').select('host_id,room_name,status').eq('id', data.streamId).single();
    const { data: admin } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    const { data: host } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'host' });
    if (streamError || !stream || stream.status !== 'live' || !(admin || (host && stream.host_id === context.userId))) throw new Error('Only the authorized host or admin can start freestyle battles');
    const key = process.env['LIVEKIT_API_KEY'];
    const secret = process.env['LIVEKIT_API_SECRET'];
    const url = process.env['LIVEKIT_URL'];
    if (!key || !secret || !url) throw new Error('Live video is unavailable');
    const { RoomServiceClient } = await import('livekit-server-sdk');
    const service = new RoomServiceClient(url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:'), key, secret);
    const connected = await service.listParticipants(stream.room_name);
    for (const id of [data.artistA, data.artistB]) {
      const artist = connected.find(p => p.identity === id);
      if (!artist || !artist.permission?.canPublish || !artist.tracks.some(t => t.source === 1 && !t.muted)) throw new Error('Both artists must be connected with live cameras before starting');
    }
    const { data: id, error } = await context.supabase.rpc('start_freestyle_battle', { _stream_id: data.streamId, _artist_a: data.artistA, _artist_b: data.artistB, _duration: data.duration });
    if (error) throw new Error(error.message);
    return id;
  });

/** Bind an already accepted pair to its video room without starting or rescheduling it. */
export const prepareFreestyle = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => streamInput.extend({ challengeId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const [stream, admin, host] = await Promise.all([
      context.supabase.from('streams').select('host_id,status').eq('id', data.streamId).single(),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'host' }),
    ]);
    if (stream.error || admin.error || host.error || !stream.data || !(admin.data === true || (host.data === true && stream.data.host_id === context.userId))) throw new Error('Only the authorized host can place this matchup');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const live = await supabaseAdmin.from('freestyle_battles').select('id').eq('stream_id', data.streamId).eq('status', 'live').limit(1);
    if (live.error || live.data?.length) throw new Error('Finish the current battle before selecting another matchup');
    // A matchup bound to a stream that has since ended (host restarted the live)
    // may move to this live stage; one bound to another still-live stage may not.
    const current = await supabaseAdmin.from('freestyle_challenges').select('stream_id').eq('id', data.challengeId).maybeSingle();
    if (current.error || !current.data) throw new Error('This accepted matchup is no longer available for this stage');
    const boundId = current.data.stream_id;
    if (boundId && boundId !== data.streamId) {
      const bound = await supabaseAdmin.from('streams').select('status').eq('id', boundId).maybeSingle();
      if (bound.error || bound.data?.status === 'live') throw new Error('This matchup is already placed on another live stage');
      // A host may only re-home a matchup they previously placed; admins may move any.
      const boundHost = await supabaseAdmin.from('streams').select('host_id').eq('id', boundId).maybeSingle();
      if (admin.data !== true && boundHost.data?.host_id !== context.userId) throw new Error('This matchup belongs to another host');
    }
    let update = supabaseAdmin.from('freestyle_challenges').update({ stream_id: data.streamId })
      .eq('id', data.challengeId).in('status', ['accepted', 'scheduled']).not('slot_number', 'is', null);
    update = boundId ? update.eq('stream_id', boundId) : update.is('stream_id', null);
    const result = await update.select('id').maybeSingle();
    if (result.error || !result.data) throw new Error('This accepted matchup is no longer available for this stage');
    return { ok: true };
  });

export const getFreestyleQueue = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: challenges, error } = await context.supabase.from('freestyle_challenges').select('*').in('status', ['pending', 'accepted', 'scheduled', 'live']).order('created_at');
    if (error) throw new Error('Could not load freestyle queue');
    const ids = [...new Set((challenges ?? []).flatMap(c => [c.artist_a_id, c.artist_b_id]))];
    const { data: profiles, error: profileError } = ids.length ? await context.supabase.from('public_profiles').select('id,display_name,stage_name,avatar_url,genre').in('id', ids) : { data: [], error: null };
    if (profileError) throw new Error('Could not load artist profiles');
    const [artist, host, admin] = await Promise.all(['artist', 'host', 'admin'].map(role => context.supabase.rpc('has_role', { _user_id: context.userId, _role: role as 'artist' | 'host' | 'admin' })));
    return { challenges: challenges ?? [], profiles: profiles ?? [], isArtist: artist.data === true, isHost: host.data === true, isAdmin: admin.data === true };
  });

export const submitFreestyleChallenge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ opponent: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc('submit_freestyle_challenge', { _opponent: data.opponent });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const respondFreestyleChallenge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ id: z.string().uuid(), accept: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc('respond_freestyle_challenge', { _id: data.id, _accept: data.accept });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const controlFreestyleChallenge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ id: z.string().uuid(), action: z.enum(['schedule', 'cancel']), streamId: z.string().uuid().optional(), scheduledAt: z.string().datetime().optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc('control_freestyle_challenge', { _id: data.id, _action: data.action, _stream_id: data.streamId, _scheduled_at: data.scheduledAt });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const endFreestyle = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ battleId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc('end_freestyle_battle', { _id: data.battleId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const voteFreestyle = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ battleId: z.string().uuid(), choice: z.enum(['a', 'b']) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc('cast_freestyle_vote', { _battle_id: data.battleId, _choice: data.choice });
    if (error) throw new Error(error.message);
    if (!result || typeof result !== 'object' || Array.isArray(result) || result.ok !== true) throw new Error('Voting is closed');
    return { ok: true };
  });

export const cancelFreestyle = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ battleId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc('cancel_freestyle_battle', { _id: data.battleId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });