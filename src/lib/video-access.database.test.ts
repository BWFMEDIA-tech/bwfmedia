import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// Snapshot of the effective SELECT policies after the shared public rule (December 16). Never deployed.
const db = new PGlite();
const owner = '11111111-1111-4111-8111-111111111111';
const viewer = '22222222-2222-4222-8222-222222222222';
const admin = '33333333-3333-4333-8333-333333333333';
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO anon,authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT $1='${admin}'::uuid AND $2='admin' $$;
    CREATE FUNCTION public.video_is_public(boolean,text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$ SELECT coalesce($1,false) AND coalesce($2,'')='approved' $$;
    CREATE TABLE videos(id text,user_id uuid,is_published boolean,storage_path text,review_status text);
    GRANT SELECT ON videos TO anon,authenticated;
    ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
    CREATE POLICY videos_public_read ON videos FOR SELECT TO anon USING(video_is_public(is_published,review_status));
    CREATE POLICY videos_signed_in_read ON videos FOR SELECT TO authenticated
      USING(video_is_public(is_published,review_status) OR (SELECT auth.uid())=user_id OR (SELECT has_role((SELECT auth.uid()),'admin')));
    INSERT INTO videos VALUES('published','${owner}',true,'${owner}/public.mp4','approved'),('draft','${owner}',false,'${owner}/draft.mp4','pending_review'),('unreviewed','${owner}',true,'${owner}/unreviewed.mp4','pending_review');`);
}, 30000);
afterAll(() => db.close());
async function read(role: string, user = '') {
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('test.uid',$1,false)", [user]);
  await db.exec(`SET ROLE ${role}`);
  return (await db.query<{id:string}>('SELECT id FROM videos ORDER BY id')).rows.map(row => row.id);
}
describe.sequential('video discovery and owner access policies', () => {
  it('guests see only published and approved videos for discovery, direct links and signing', async () => expect(await read('anon')).toEqual(['published']));
  it('unrelated signed-in viewers cannot read unpublished or unapproved videos', async () => expect(await read('authenticated',viewer)).toEqual(['published']));
  it('owners retain access to their unpublished videos', async () => expect(await read('authenticated',owner)).toEqual(['draft','published','unreviewed']));
  it('admins retain review access to unpublished videos', async () => expect(await read('authenticated',admin)).toEqual(['draft','published','unreviewed']));
});
