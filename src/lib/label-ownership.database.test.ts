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
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated,anon;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE label_members(id uuid DEFAULT gen_random_uuid(), label_id uuid, user_id uuid, role text, updated_at timestamptz, UNIQUE(label_id,user_id));
    CREATE TABLE label_invites(id uuid DEFAULT gen_random_uuid(),label_id uuid,created_by uuid,code text UNIQUE,role text,kind text DEFAULT 'team',status text DEFAULT 'pending',expires_at timestamptz DEFAULT now()+interval '7 days',accepted_by uuid,updated_at timestamptz);
    CREATE TABLE label_artists(label_id uuid,artist_id uuid,status text,invited_by uuid,updated_at timestamptz,UNIQUE(label_id,artist_id));
    CREATE FUNCTION has_label_access(_label_id uuid,_user_id uuid,_roles text[]) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM label_members WHERE label_id=_label_id AND user_id=_user_id AND (_roles IS NULL OR role=ANY(_roles))) $$;
    GRANT SELECT,INSERT,UPDATE,DELETE ON label_members,label_invites TO authenticated;
    ALTER TABLE label_members ENABLE ROW LEVEL SECURITY; ALTER TABLE label_invites ENABLE ROW LEVEL SECURITY;
    CREATE POLICY members_read ON label_members FOR SELECT TO authenticated USING(user_id=auth.uid() OR has_label_access(label_id,auth.uid(),NULL));
    CREATE POLICY members_manage ON label_members FOR ALL TO authenticated USING(has_label_access(label_id,auth.uid(),ARRAY['owner','manager'])) WITH CHECK(has_label_access(label_id,auth.uid(),ARRAY['owner','manager']));
    CREATE POLICY invites_manage ON label_invites FOR ALL TO authenticated USING(has_label_access(label_id,auth.uid(),ARRAY['owner','manager'])) WITH CHECK(has_label_access(label_id,auth.uid(),ARRAY['owner','manager']) AND created_by=auth.uid());
    INSERT INTO label_members(label_id,user_id,role) VALUES('${uid(10)}','${uid(1)}','owner'),('${uid(10)}','${uid(2)}','manager'),('${uid(10)}','${uid(3)}','anr');
    INSERT INTO label_invites(label_id,created_by,code,role) VALUES('${uid(10)}','${uid(2)}','legacy-manager-owner','owner'),('${uid(10)}','${uid(1)}','approved-owner','owner'),('${uid(10)}','${uid(2)}','ordinary','finance');`);
  await db.exec(readFileSync("drizzle/migrations/0069_protect_label_ownership_grants.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0070_preserve_label_invite_trigger_fields.sql", "utf8"));
}, 30000);
afterAll(async () => { await db.close(); });
describe("label ownership boundaries", () => {
  it("blocks managers creating owner invitations directly", async () => {
    await actor(2);
    await expect(db.exec(`INSERT INTO label_invites(label_id,created_by,code,role) VALUES('${uid(10)}','${uid(2)}','attack','owner')`)).rejects.toThrow("Only a label owner");
  });
  it("blocks manager promotion through member updates and inserts", async () => {
    await actor(2);
    await expect(db.exec(`UPDATE label_members SET role='owner' WHERE user_id='${uid(3)}'`)).rejects.toThrow("Only a label owner");
    await expect(db.exec(`INSERT INTO label_members(label_id,user_id,role) VALUES('${uid(10)}','${uid(4)}','owner')`)).rejects.toThrow("Only a label owner");
  });
  it("blocks old manager-created ownership invites at acceptance", async () => {
    await actor(2);
    await expect(db.query("SELECT accept_label_invite('legacy-manager-owner')")).rejects.toThrow("Only a label owner");
  });
  it("prevents managers removing or demoting an owner", async () => {
    await actor(2);
    await expect(db.exec(`UPDATE label_members SET role='finance' WHERE user_id='${uid(1)}'`)).rejects.toThrow("Only a label owner");
    await expect(db.exec(`DELETE FROM label_members WHERE user_id='${uid(1)}'`)).rejects.toThrow("Only a label owner");
  });
  it("preserves ordinary manager invitations and revocation", async () => {
    await actor(2);
    await db.exec(`INSERT INTO label_invites(label_id,created_by,code,role) VALUES('${uid(10)}','${uid(2)}','revocable','anr')`);
    await db.exec("UPDATE label_invites SET status='revoked' WHERE code='revocable'");
    await actor(4); await db.query("SELECT accept_label_invite('ordinary')");
    expect((await db.query<{ role: string }>(`SELECT role FROM label_members WHERE user_id='${uid(4)}'`)).rows[0]?.role).toBe("finance");
  });
  it("preserves owner-approved grants and single-use acceptance", async () => {
    await actor(1); await db.exec(`UPDATE label_members SET role='owner' WHERE user_id='${uid(3)}'`);
    await actor(5); await db.query("SELECT accept_label_invite('approved-owner')");
    expect((await db.query<{ role: string }>(`SELECT role FROM label_members WHERE user_id='${uid(5)}'`)).rows[0]?.role).toBe("owner");
    await expect(db.query("SELECT accept_label_invite('approved-owner')")).rejects.toThrow("already used");
  });
  it("denies anonymous acceptance and outsider writes", async () => {
    await actor(null); await expect(db.query("SELECT accept_label_invite('ordinary')")).rejects.toThrow("permission denied");
    await actor(6); await expect(db.exec(`INSERT INTO label_members(label_id,user_id,role) VALUES('${uid(10)}','${uid(6)}','owner')`)).rejects.toThrow();
  });
});