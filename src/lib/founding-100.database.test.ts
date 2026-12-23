import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function actor(n: number | null) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.uid',$1,false)", [n === null ? "" : uid(n)]);
  await db.exec(n === null ? "SET ROLE anon" : "SET ROLE authenticated");
}
beforeAll(async () => {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;
    CREATE TYPE app_role AS ENUM ('admin','artist','host','listener');
    CREATE TABLE user_roles(user_id uuid, role app_role);
    CREATE FUNCTION has_role(_user_id uuid,_role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;
    CREATE TABLE profiles(id uuid PRIMARY KEY, public_id uuid, stage_name text, display_name text, username text, avatar_url text, genre text);
    CREATE TABLE admin_audit_log(actor_id uuid, actor_email text, action text, category text, target_type text, target_id text, summary text, metadata jsonb);
    INSERT INTO profiles(id,display_name) SELECT ('00000000-0000-4000-8000-' || lpad(g::text,12,'0'))::uuid,'Member '||g FROM generate_series(1,10) g;
    INSERT INTO user_roles VALUES('${uid(1)}','admin'),('${uid(2)}','artist'),('${uid(3)}','host'),('${uid(4)}','listener');`);
  await db.exec(readFileSync("drizzle/migrations/0075_founding_100_artists.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0076_founding_100_all_member_types.sql", "utf8"));
}, 30_000);
afterAll(() => db.close());

describe("Founding 100 member permissions", () => {
  it.each([[2,"artist"],[3,"host"],[4,"listener"],[5,"dj"],[6,"label"]] as const)("accepts account %i applying as %s without assigning a number", async (n,type) => {
    await actor(n);
    await db.query("SELECT apply_founding_artist($1,'Music','Bio','https://tunevio.com',$2)", [`Member ${n}`,type]);
    const own = await db.query<{ status: string; member_type: string; membership_number: number | null }>("SELECT status,member_type,membership_number FROM founding_artists");
    expect(own.rows).toEqual([{status:"pending",member_type:type,membership_number:null}]);
  });
  it("keeps anonymous users out of applications and admin changes", async () => {
    await actor(null);
    await expect(db.query("SELECT apply_founding_artist('No','Music','Bio','https://tunevio.com','listener')")).rejects.toThrow();
    await expect(db.query("SELECT admin_add_founding_artist($1,NULL,NULL,'listener')",[uid(7)])).rejects.toThrow();
    expect((await db.query("SELECT * FROM get_founding_members()")).rows).toEqual([]);
  });
  it("prevents duplicate applications and self-approval", async () => {
    await actor(4);
    await expect(db.query("SELECT apply_founding_artist('Again','Music','Bio','https://tunevio.com','listener')")).rejects.toThrow("already applied");
    const own = (await db.query<{id:string}>("SELECT id FROM founding_artists")).rows[0];
    if (!own) throw new Error("Missing application");
    await expect(db.query("SELECT decide_founding_artist($1,'approve')",[own.id])).rejects.toThrow("Administrators only");
    await expect(db.query("SELECT admin_add_founding_artist($1,NULL,NULL,'listener')",[uid(7)])).rejects.toThrow("Administrators only");
  });
  it("does not let a listener claim an artist or host role", async () => {
    await actor(7);
    for (const type of ["artist","host"]) {
      await expect(db.query("SELECT apply_founding_artist('No','Music','Bio','https://tunevio.com',$1)",[type])).rejects.toThrow("not set up");
    }
    expect((await db.query("SELECT * FROM founding_artists")).rows).toEqual([]);
  });
  it("lets only admins approve every member type, retire numbers and restore the same number", async () => {
    await actor(1);
    const pending = (await db.query<{id:string}>("SELECT id FROM founding_artists ORDER BY artist_name")).rows;
    for (const r of pending) await db.query("SELECT decide_founding_artist($1,'approve')",[r.id]);
    expect((await db.query<{n:number}>("SELECT count(*)::int n FROM founding_artists WHERE status='approved'")).rows[0]?.n).toBe(5);
    const first = pending[0];
    if (!first) throw new Error("Missing member");
    await db.query("SELECT decide_founding_artist($1,'revoke')",[first.id]);
    const add = await db.query<{number:number}>("SELECT admin_add_founding_artist($1,NULL,NULL,'listener') AS number",[uid(7)]);
    expect(add.rows[0]?.number).toBe(6);
    await db.query("SELECT decide_founding_artist($1,'restore')",[first.id]);
    expect((await db.query<{n:number}>("SELECT membership_number n FROM founding_artists WHERE id=$1",[first.id])).rows[0]?.n).toBe(1);
    await actor(null);
    const publicRows = (await db.query<{member_type:string}>("SELECT * FROM get_founding_members()")).rows;
    expect(publicRows.map(r=>r.member_type).sort()).toEqual(["artist","dj","host","label","listener","listener"]);
    expect(Object.keys(publicRows[0] ?? {})).not.toContain("bio");
  });
});