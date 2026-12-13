import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = 1, MEMBER = 2, OTHER = 3;

async function actor(n: number | null) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.uid',$1,false)", [n === null ? "" : uid(n)]);
  await db.exec(n === null ? "SET ROLE anon" : "SET ROLE authenticated");
}
const draft = (slug: string, body: string, date: string | null = "2027-01-01") =>
  db.query("SELECT admin_save_legal_draft($1,$2,'general','',$3,$4,'note',true,'private note')", [slug, "Prize Rules", body, date]);

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated,anon,service_role;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TYPE app_role AS ENUM ('admin','user','artist');
    CREATE TABLE user_roles(user_id uuid, role app_role);
    CREATE FUNCTION has_role(_user_id uuid,_role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;
    CREATE TABLE profiles(id uuid PRIMARY KEY, display_name text);
    CREATE TABLE admin_audit_log(id uuid DEFAULT gen_random_uuid(), actor_id uuid, action text, category text, target_type text, target_id text, summary text, metadata jsonb);
    INSERT INTO user_roles VALUES('${uid(ADMIN)}','admin');`);
  await db.exec(readFileSync("drizzle/migrations/0073_legal_center.sql", "utf8").replaceAll("--> statement-breakpoint", ""));
}, 60_000);

describe("legal center access rules", () => {
  it("starts with the 8 existing policies published and the 17 new ones as drafts", async () => {
    const { rows } = await db.query<{ published: number; drafts: number }>(
      "SELECT count(*) FILTER (WHERE published_version IS NOT NULL)::int AS published, count(*) FILTER (WHERE published_version IS NULL)::int AS drafts FROM legal_documents");
    expect(rows[0]).toEqual({ published: 8, drafts: 17 });
  });

  it("never names BWF in any seeded document", async () => {
    const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM legal_document_versions WHERE body ~* 'bwf' OR title ~* 'bwf'");
    expect(rows[0]!.n).toBe(0);
  });

  it("hides drafts and private notes from visitors and members", async () => {
    for (const who of [null, MEMBER]) {
      await actor(who);
      const docs = await db.query<{ slug: string }>("SELECT slug FROM legal_documents");
      expect(docs.rows).toHaveLength(8);
      const versions = await db.query("SELECT 1 FROM legal_document_versions WHERE document_slug='artist-royalty-agreement'");
      expect(versions.rows).toHaveLength(0);
      await expect(db.query("SELECT review_notes FROM legal_documents")).rejects.toThrow(/permission denied/);
    }
  });

  it("lets only administrators draft, publish and unpublish", async () => {
    await actor(MEMBER);
    await expect(draft("prize-rules", "## Rules\nText")).rejects.toThrow(/Administrator access required/);
    await expect(db.query("SELECT admin_publish_legal_document('community-guidelines')")).rejects.toThrow(/Administrator access required/);
    await expect(db.query("SELECT admin_list_legal_documents()")).rejects.toThrow(/Administrator access required/);
    await expect(db.query("UPDATE legal_documents SET published_version=1 WHERE slug='community-guidelines'")).rejects.toThrow(/permission denied/);
    await actor(null);
    await expect(db.query("SELECT admin_list_legal_documents()")).rejects.toThrow(/permission denied/);

    await actor(ADMIN);
    await draft("prize-rules", "## Rules\nText", null);
    await expect(db.query("SELECT admin_publish_legal_document('prize-rules')")).rejects.toThrow(/effective date/);
    await draft("prize-rules", "## Rules\nText");
    await db.query("SELECT admin_publish_legal_document('prize-rules')");
    await actor(null);
    expect((await db.query("SELECT 1 FROM legal_documents WHERE slug='prize-rules'")).rows).toHaveLength(1);
  });

  it("records acceptance only for the signed-in member and only for published documents", async () => {
    await actor(null);
    await expect(db.query("SELECT accept_legal_document('prize-rules','button')")).rejects.toThrow(/permission denied/);
    await actor(MEMBER);
    await expect(db.query("SELECT accept_legal_document('community-guidelines','button')")).rejects.toThrow(/not published/);
    await db.query("SELECT accept_legal_document('prize-rules','checkbox')");
    await db.query("SELECT accept_legal_document('prize-rules','checkbox')");
    const mine = await db.query<{ document_version: number; consent_method: string }>("SELECT document_version, consent_method FROM legal_acceptances");
    expect(mine.rows).toEqual([{ document_version: 1, consent_method: "checkbox" }]);
    await expect(db.query(`INSERT INTO legal_acceptances(user_id,document_slug,document_version,document_title,consent_method) VALUES('${uid(OTHER)}','prize-rules',1,'x','button')`)).rejects.toThrow(/permission denied/);
    await expect(db.query("DELETE FROM legal_acceptances")).rejects.toThrow(/permission denied/);
    await actor(OTHER);
    expect((await db.query("SELECT 1 FROM legal_acceptances")).rows).toHaveLength(0);
  });

  it("keeps old versions and asks for acceptance again after a new version is published", async () => {
    await actor(ADMIN);
    await draft("prize-rules", "## Rules\nNew text");
    await actor(MEMBER);
    let status = (await db.query<{ s: any[] }>("SELECT get_my_legal_status() AS s")).rows[0]!.s;
    expect(status[0]).toMatchObject({ slug: "prize-rules", current_version: 1, accepted_version: 1 });
    await actor(ADMIN);
    await db.query("SELECT admin_publish_legal_document('prize-rules')");
    const list = (await db.query<{ l: any[] }>("SELECT admin_list_legal_documents() AS l")).rows[0]!.l;
    expect(list.find((d) => d.slug === "prize-rules")).toMatchObject({ published_version: 2, accepted_current: 0, needs_reaccept: 1 });
    await actor(MEMBER);
    status = (await db.query<{ s: any[] }>("SELECT get_my_legal_status() AS s")).rows[0]!.s;
    expect(status[0]).toMatchObject({ current_version: 2, accepted_version: 1 });
    const history = await db.query<{ version: number; body: string }>("SELECT version, body FROM legal_document_versions WHERE document_slug='prize-rules' ORDER BY version");
    expect(history.rows.map((r) => r.body)).toEqual(["## Rules\nText", "## Rules\nNew text"]);

    await actor(ADMIN);
    await db.query("SELECT admin_unpublish_legal_document('prize-rules')");
    await actor(null);
    expect((await db.query("SELECT 1 FROM legal_document_versions WHERE document_slug='prize-rules'")).rows).toHaveLength(0);
  });
});
