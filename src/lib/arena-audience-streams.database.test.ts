import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const db = new PGlite();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const HOST = 1, ARTIST = 2, ROOM = 10, ROOM_B = 11, OFF_AIR = 12, SONG = 100, ROOM_SONG = 101, ROOM_B_SONG = 102, OFF_SONG = 103, QUEUED = 104;
async function actor(n: number | null, role = 'authenticated') {
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('test.uid',$1,false)", [n === null ? '' : id(n)]);
  await db.exec(`SET ROLE ${role}`);
}
const start = async (listener: number, track = ROOM_SONG) => {
  await actor(listener);
  return (await db.query<{ e: string | null }>('SELECT start_arena_audience_stream($1) AS e', [id(track)])).rows[0]?.e ?? null;
};
const report = async (listener: number, event: string, seconds = 30) => {
  await actor(listener);
  return (await db.query<{ q: boolean }>('SELECT update_stream_playback_progress($1,$2) AS q', [event, seconds])).rows[0]?.q;
};
/** Move a listen back in time so the server clock sees real elapsed seconds. */
const age = async (event: string, seconds: number) => {
  await db.exec('RESET ROLE');
  await db.query(`UPDATE stream_events SET created_at = now() - ($2 || ' seconds')::interval WHERE id = $1`, [event, String(seconds)]);
};
const admin = async <T,>(sql: string, params: unknown[] = []) => { await db.exec('RESET ROLE'); return (await db.query<T>(sql, params)).rows; };

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated,anon,service_role;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE streams(id uuid PRIMARY KEY, host_id uuid, status text);
    CREATE TABLE play_tracks(id uuid PRIMARY KEY, stream_id uuid, artist_user_id uuid, status text, source_track_id uuid, play_count integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE stream_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, track_id uuid, duration_played_seconds integer NOT NULL DEFAULT 0, client_session_id text, metadata jsonb NOT NULL DEFAULT '{}', is_suspicious boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
    CREATE FUNCTION record_stream_event(p_track_id uuid, p_duration_played_seconds integer, p_full_listen boolean, p_liked boolean, p_saved boolean, p_shared boolean, p_client_session_id text, p_metadata jsonb)
      RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$ DECLARE v uuid; BEGIN
        INSERT INTO stream_events(user_id, track_id, duration_played_seconds, client_session_id, metadata)
        VALUES (auth.uid(), p_track_id, p_duration_played_seconds, p_client_session_id, p_metadata) RETURNING id INTO v;
        RETURN jsonb_build_object('id', v); END $$;
    INSERT INTO streams VALUES ('${id(ROOM)}','${id(HOST)}','live'),('${id(ROOM_B)}','${id(HOST)}','live'),('${id(OFF_AIR)}','${id(HOST)}','ended');
    INSERT INTO play_tracks(id, stream_id, artist_user_id, status, source_track_id) VALUES
      ('${id(SONG)}','${id(ROOM_B)}','${id(ARTIST)}','queued',null),
      ('${id(ROOM_SONG)}','${id(ROOM)}','${id(ARTIST)}','playing','${id(SONG)}'),
      ('${id(ROOM_B_SONG)}','${id(ROOM_B)}','${id(ARTIST)}','playing',null),
      ('${id(OFF_SONG)}','${id(OFF_AIR)}','${id(ARTIST)}','playing',null),
      ('${id(QUEUED)}','${id(ROOM)}','${id(ARTIST)}','queued',null);`);
  await db.exec(readFileSync('drizzle/migrations/0068_arena_audience_streams.sql', 'utf8'));
}, 30000);
afterAll(() => db.close());

const qualified = () => admin<{ n: number }>(`SELECT count(*)::int AS n FROM stream_events WHERE duration_played_seconds >= 30 AND metadata->>'source'='arena_room' AND metadata->>'arena_track_id'=$1`, [id(ROOM_SONG)]);

describe.sequential('Arena room listener streams', () => {
  it('refuses visitors without an account', async () => {
    await actor(null, 'anon');
    await expect(db.query('SELECT start_arena_audience_stream($1)', [id(ROOM_SONG)])).rejects.toThrow('permission denied');
  });
  it('gives the host and the song artist no stream', async () => {
    expect(await start(HOST)).toBeNull();
    expect(await start(ARTIST)).toBeNull();
  });
  it('gives nothing for a queued song or a room that is off air', async () => {
    expect(await start(20, QUEUED)).toBeNull();
    expect(await start(20, OFF_SONG)).toBeNull();
  });
  it('one listener earns exactly one stream after 30 seconds, credited to the original song', async () => {
    const event = await start(20);
    expect(event).toBeTruthy();
    expect(await report(20, event!)).toBe(false);
    await age(event!, 29);
    expect(await report(20, event!)).toBe(false);
    await age(event!, 31);
    expect(await report(20, event!)).toBe(true);
    expect(await report(20, event!)).toBe(true);
    expect((await qualified())[0]?.n).toBe(1);
    const rows = await admin<{ track_id: string; play_count: number }>('SELECT e.track_id, t.play_count FROM stream_events e JOIN play_tracks t ON t.id=e.track_id WHERE e.id=$1', [event]);
    expect(rows[0]).toEqual({ track_id: id(SONG), play_count: 1 });
  });
  it('a second tab reuses the same record instead of earning twice', async () => {
    const first = await start(21);
    expect(await start(21)).toBe(first);
  });
  it('twenty listeners earn twenty streams, one each', async () => {
    for (let n = 30; n < 50; n++) {
      const event = await start(n);
      await age(event!, 31);
      expect(await report(n, event!)).toBe(true);
    }
    expect((await qualified())[0]?.n).toBe(21);
    expect((await admin<{ play_count: number }>('SELECT play_count FROM play_tracks WHERE id=$1', [id(SONG)]))[0]?.play_count).toBe(21);
  });
  it('a listener cannot report another listener\'s record', async () => {
    const event = await start(60);
    await age(event!, 31);
    await expect(report(61, event!)).rejects.toThrow('Unknown playback');
  });
  it('blocks listening to two rooms at once', async () => {
    expect(await start(62)).toBeTruthy();
    expect(await start(62, ROOM_B_SONG)).toBeNull();
  });
  it('gives no stream when the host skips before 30 seconds', async () => {
    const event = await start(63);
    await age(event!, 31);
    await admin(`UPDATE play_tracks SET status='skipped', updated_at = now() - interval '20 seconds' WHERE id=$1`, [id(ROOM_SONG)]);
    expect(await report(63, event!)).toBe(false);
    await admin(`UPDATE play_tracks SET status='playing', updated_at = now() WHERE id=$1`, [id(ROOM_SONG)]);
  });
  it('gives no stream to a record flagged as suspicious', async () => {
    const event = await start(64);
    await age(event!, 31);
    await admin('UPDATE stream_events SET is_suspicious = true WHERE id=$1', [event]);
    expect(await report(64, event!)).toBe(false);
  });
});
