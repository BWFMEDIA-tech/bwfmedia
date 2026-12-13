import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const LISTENER = 1, ARTIST = 2, HOST = 3;
async function actor(n: number) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.uid',$1,false)", [uid(n)]);
  await db.exec("SET ROLE authenticated");
}
const insert = (host: number, kind: string) =>
  db.exec(`INSERT INTO broadcasts(host_id,stream_title,stream_status,playback_source) VALUES('${uid(host)}','Live','live','{"kind":"${kind}"}')`);

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TYPE app_role AS ENUM ('admin','host','artist','listener');
    CREATE TABLE user_roles(user_id uuid, role app_role);
    CREATE FUNCTION has_role(_user_id uuid,_role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;
    CREATE TABLE broadcasts(id uuid DEFAULT gen_random_uuid(), host_id uuid, stream_title text, stream_status text, playback_source jsonb);
    GRANT SELECT,INSERT ON broadcasts TO authenticated; ALTER TABLE broadcasts ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Hosts can create their broadcasts" ON broadcasts FOR INSERT TO authenticated WITH CHECK (auth.uid() = host_id);
    INSERT INTO user_roles VALUES('${uid(LISTENER)}','listener'),('${uid(ARTIST)}','artist'),('${uid(HOST)}','host');`);
  await db.exec(readFileSync("drizzle/migrations/0071_broadcasts_require_broadcaster_role.sql", "utf8"));
}, 30000);
afterAll(async () => { await db.close(); });

describe("who can create a broadcast", () => {
  it("refuses a listener advertising an external live broadcast", async () => {
    await actor(LISTENER);
    await expect(insert(LISTENER, "external")).rejects.toThrow(/row-level security/);
  });
  it("refuses a listener creating any broadcast", async () => {
    await actor(LISTENER);
    await expect(insert(LISTENER, "stage")).rejects.toThrow(/row-level security/);
  });
  it("lets an artist start an external link broadcast for themselves only", async () => {
    await actor(ARTIST);
    await expect(insert(ARTIST, "external")).resolves.toBeDefined();
    await expect(insert(HOST, "external")).rejects.toThrow(/row-level security/);
  });
  it("lets a host create a stage broadcast but not an external link one", async () => {
    await actor(HOST);
    await expect(insert(HOST, "stage")).resolves.toBeDefined();
    await expect(insert(HOST, "external")).rejects.toThrow(/row-level security/);
  });
});
