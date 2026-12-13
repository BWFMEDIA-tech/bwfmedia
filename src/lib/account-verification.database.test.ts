import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ADMIN = 1, HOST = 2, ARTIST = 3, DJ = 4, LABEL = 5, SNEAKY = 6, LISTENER = 7, UNVERIFIED = 8, OLD_HOST = 9, OLD_LABEL = 10;

async function actor(n: number | null) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.uid',$1,false)", [n === null ? "" : uid(n)]);
  await db.exec(n === null ? "SET ROLE anon" : "SET ROLE authenticated");
}
async function root() { await db.exec("RESET ROLE"); await db.query("SELECT set_config('test.uid','',false)"); }
async function signup(n: number, meta: Record<string, unknown>, confirmed = true) {
  await root();
  await db.query("INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,$2,$3)", [uid(n), `u${n}@example.com`, JSON.stringify(meta)]);
  if (confirmed) await db.query("UPDATE auth.users SET email_confirmed_at=now() WHERE id=$1", [uid(n)]);
}
async function roles(n: number) {
  await root();
  return (await db.query<{ role: string }>("SELECT role::text FROM user_roles WHERE user_id=$1 ORDER BY 1", [uid(n)])).rows.map((r) => r.role);
}
async function appId(n: number, type: string) {
  await root();
  return (await db.query<{ id: string }>("SELECT id FROM account_applications WHERE user_id=$1 AND account_type=$2", [uid(n), type])).rows[0]!.id;
}
async function status(n: number, type: string) {
  await root();
  return (await db.query<{ status: string }>("SELECT status FROM account_applications WHERE user_id=$1 AND account_type=$2", [uid(n), type])).rows[0]?.status;
}
const decide = (id: string, decision: string, message = "", note = "") =>
  db.query("SELECT decide_account_application($1,$2,$3,$4)", [id, decision, message, note]);

const person = { legal_first_name: "Sam", legal_last_name: "Lee", date_of_birth: "1990-04-02", country: "United States" };
const hostApp = { account_type: "host", ...person, bio: "Radio host", hosting_bio: "Indie talk", years_experience: "5", host_agreement: "yes", community_guidelines: "yes" };
const djApp = { account_type: "dj", ...person, bio: "Club DJ", years_experience: "8", city: "Austin", dj_agreement: "yes", licensing_ack: "yes" };
const labelApp = { account_type: "label", ...person, bio: "Indie label", legal_business_name: "Nova LLC", label_name: "Nova", business_phone: "555-0100",
  business_address: "1 Main St", website: "https://nova.example", label_agreement: "yes", representation_ack: "yes" };

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated,anon,service_role;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE auth.users(id uuid PRIMARY KEY, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb);
    CREATE SCHEMA storage; GRANT USAGE ON SCHEMA storage TO authenticated,anon;
    CREATE TABLE storage.objects(bucket_id text, name text);
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
    GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated,anon; ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE TYPE app_role AS ENUM ('admin','user','host','artist','moderator','member','listener','manager');
    CREATE TABLE user_roles(user_id uuid, role app_role, UNIQUE(user_id,role));
    GRANT SELECT,INSERT,UPDATE,DELETE ON user_roles TO authenticated; ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY own_roles ON user_roles FOR SELECT TO authenticated USING(user_id=auth.uid());
    CREATE FUNCTION has_role(_user_id uuid,_role app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=_user_id AND role=_role) $$;
    CREATE TABLE profiles(id uuid PRIMARY KEY, display_name text, avatar_url text, stage_name text, genre text, bio text);
    CREATE TABLE user_accounts(user_id uuid PRIMARY KEY, email text, interests text[], location text, updated_at timestamptz);
    CREATE TABLE admin_audit_log(id uuid DEFAULT gen_random_uuid(), actor_id uuid, action text, category text, target_type text, target_id text, summary text, metadata jsonb);
    CREATE TABLE labels(id uuid DEFAULT gen_random_uuid(), owner_id uuid, name text);
    GRANT SELECT,INSERT ON labels TO authenticated; ALTER TABLE labels ENABLE ROW LEVEL SECURITY;
    CREATE POLICY labels_insert ON labels FOR INSERT TO authenticated WITH CHECK(owner_id=auth.uid());
    CREATE POLICY labels_read ON labels FOR SELECT TO authenticated USING(owner_id=auth.uid());
    CREATE TABLE account_applications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, account_type text NOT NULL,
      status text NOT NULL DEFAULT 'pending_review', legal_first_name text, legal_last_name text, date_of_birth date, country text, state_province text,
      details jsonb NOT NULL DEFAULT '{}', review_note text, reviewed_by uuid, reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,account_type),
      CONSTRAINT account_applications_status_check CHECK (status IN ('pending_review','approved','rejected','info_requested')),
      CONSTRAINT account_applications_account_type_check CHECK (account_type IN ('artist','dj','host','label')));
    GRANT ALL ON account_applications TO authenticated,anon; ALTER TABLE account_applications ENABLE ROW LEVEL SECURITY;
    CREATE POLICY admin_read ON account_applications FOR SELECT TO authenticated USING(has_role(auth.uid(),'admin'));
    CREATE POLICY own_read ON account_applications FOR SELECT TO authenticated USING(auth.uid()=user_id);`);
  await db.exec(readFileSync("drizzle/migrations/0041_signup_roles_require_verified_email.sql", "utf8"));
  await db.exec(readFileSync("drizzle/migrations/0072_role_based_signup_verification.sql", "utf8").replaceAll("--> statement-breakpoint", ""));
  await db.exec(`CREATE TRIGGER on_auth_user_capture_application AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION capture_signup_application();
    CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
    INSERT INTO user_roles VALUES('${uid(ADMIN)}','admin'),('${uid(OLD_HOST)}','host');
    INSERT INTO labels(owner_id,name) VALUES('${uid(OLD_LABEL)}','Existing label');
    INSERT INTO storage.objects VALUES('verification-documents','${uid(LABEL)}/label/1-registration.pdf'),('verification-documents','${uid(HOST)}/host/1-id.pdf'),('avatars','${uid(HOST)}/a.png');`);
  await signup(HOST, { role: "host", display_name: "Host", application: hostApp });
  await signup(ARTIST, { role: "artist", display_name: "Artist", bio: "Singer", application: { account_type: "artist", ...person, rights_ack: "yes" } });
  await signup(DJ, { role: "artist", display_name: "DJ", application: djApp });
  await signup(LABEL, { role: "artist", display_name: "Nova", application: labelApp });
  await signup(SNEAKY, { role: "admin", display_name: "Sneaky", application: { account_type: "host", ...person, status: "approved" } });
  await signup(LISTENER, { role: "listener", display_name: "Fan", application: { account_type: "listener", legal_first_name: "Ana", legal_last_name: "Diaz", date_of_birth: "2000-01-01" } });
  await signup(UNVERIFIED, { role: "host", display_name: "Waiting", application: hostApp }, false);
  await root();
  await db.exec(`UPDATE profiles SET avatar_url='photo.webp' WHERE id IN ('${uid(HOST)}','${uid(DJ)}','${uid(LABEL)}','${uid(UNVERIFIED)}')`);
}, 60000);
afterAll(async () => { await db.close(); });

describe("role assignment at signup", () => {
  it("gives artists their tools once the email is confirmed", async () => {
    expect(await roles(ARTIST)).toEqual(["artist", "member"]);
  });
  it("never grants host, DJ or label access from the signup choice", async () => {
    expect(await roles(HOST)).toEqual(["member"]);
    expect(await roles(DJ)).toEqual(["member"]);
    expect(await roles(LABEL)).toEqual(["member"]);
    expect(await status(HOST, "host")).toBe("pending_review");
  });
  it("ignores an admin role or approved status sent with signup", async () => {
    expect(await roles(SNEAKY)).toEqual(["member"]);
    expect(await status(SNEAKY, "host")).toBe("pending_review");
  });
  it("stores listener identity privately without a review", async () => {
    expect(await roles(LISTENER)).toEqual(["member"]);
    expect(await status(LISTENER, "listener")).toBe("approved");
  });
  it("saves the signup biography on the profile", async () => {
    await root();
    expect((await db.query<{ bio: string }>("SELECT bio FROM profiles WHERE id=$1", [uid(ARTIST)])).rows[0]?.bio).toBe("Singer");
  });
  it("keeps access for hosts who were approved before this change", async () => {
    expect(await roles(OLD_HOST)).toEqual(["host"]);
  });
});

describe("unauthorized changes", () => {
  it("blocks members changing their own status or role", async () => {
    await actor(HOST);
    await db.exec("UPDATE account_applications SET status='approved'");
    expect(await status(HOST, "host")).toBe("pending_review");
    await actor(HOST);
    await expect(db.exec(`INSERT INTO user_roles VALUES('${uid(HOST)}','host')`)).rejects.toThrow();
    await expect(db.exec(`INSERT INTO account_applications(user_id,account_type,status) VALUES('${uid(HOST)}','dj','approved')`)).rejects.toThrow();
  });
  it("blocks members and visitors from deciding applications", async () => {
    const id = await appId(HOST, "host");
    await actor(HOST);
    await expect(decide(id, "approved")).rejects.toThrow("Forbidden");
    await expect(db.query("SELECT review_account_application($1,'approved','')", [id])).rejects.toThrow("Forbidden");
    await actor(null);
    await expect(decide(id, "approved")).rejects.toThrow();
  });
  it("hides other people's applications and all review history from members", async () => {
    await actor(DJ);
    expect((await db.query("SELECT 1 FROM account_applications")).rows).toHaveLength(1);
    expect((await db.query("SELECT 1 FROM account_application_events")).rows).toHaveLength(0);
    await expect(db.exec(`INSERT INTO account_application_events(application_id,user_id,action) SELECT id,user_id,'approved' FROM account_applications`)).rejects.toThrow();
  });
});

describe("administrator review", () => {
  it("requires a message to reject, request information or suspend", async () => {
    const id = await appId(HOST, "host");
    await actor(ADMIN);
    for (const d of ["rejected", "info_requested", "suspended"]) await expect(decide(id, d, " ")).rejects.toThrow("message");
  });
  it("refuses to approve an incomplete application or an unverified email", async () => {
    const sneaky = await appId(SNEAKY, "host"), waiting = await appId(UNVERIFIED, "host");
    await actor(ADMIN);
    await expect(decide(sneaky, "approved")).rejects.toThrow("incomplete");
    await expect(decide(waiting, "approved")).rejects.toThrow("verified their email");
    expect(await roles(UNVERIFIED)).toEqual(["member"]);
  });
  it("grants host access on approval and records history and the audit log", async () => {
    const id = await appId(HOST, "host");
    await actor(ADMIN);
    await decide(id, "in_review", "", "Checked demo link");
    await decide(id, "approved", "Welcome aboard");
    expect(await roles(HOST)).toEqual(["host", "member"]);
    await actor(ADMIN);
    const events = (await db.query<{ action: string; internal_note: string | null }>("SELECT action,internal_note FROM account_application_events WHERE application_id=$1 ORDER BY created_at", [id])).rows;
    expect(events.map((e) => e.action)).toEqual(["submitted", "in_review", "approved"]);
    expect(events[1]?.internal_note).toBe("Checked demo link");
    await root();
    expect((await db.query<{ action: string }>("SELECT action FROM admin_audit_log WHERE target_id=$1 ORDER BY action", [id])).rows.map((r) => r.action))
      .toEqual(["application.approved", "application.in_review"]);
  });
  it("grants DJs their tools only on approval", async () => {
    const id = await appId(DJ, "dj");
    await actor(ADMIN); await decide(id, "approved");
    expect(await roles(DJ)).toEqual(["artist", "member"]);
  });
  it("removes access on suspension, blocks self-reactivation and restores on approval", async () => {
    const id = await appId(HOST, "host");
    await actor(ADMIN); await decide(id, "suspended", "Guideline breach");
    expect(await roles(HOST)).toEqual(["member"]);
    await root(); await db.query("SELECT grant_requested_signup_role($1,$2)", [uid(HOST), JSON.stringify({ role: "artist" })]);
    expect(await roles(HOST)).toEqual(["member"]);
    await actor(HOST);
    await expect(db.query("SELECT submit_account_application('host',$1)", [JSON.stringify(hostApp)])).rejects.toThrow("already been decided");
    await actor(ADMIN); await decide(id, "approved", "Restored after review");
    expect(await roles(HOST)).toEqual(["host", "member"]);
  });
  it("revokes host access when an approved application is later rejected", async () => {
    const id = await appId(HOST, "host");
    await actor(ADMIN); await decide(id, "rejected", "Revoked");
    expect(await roles(HOST)).toEqual(["member"]);
  });
  it("stops administrators reviewing their own application", async () => {
    await actor(ADMIN);
    const { rows } = await db.query<{ id: string }>("SELECT submit_account_application('host',$1) AS id", [JSON.stringify(hostApp)]);
    await expect(decide(rows[0]!.id, "approved")).rejects.toThrow("own application");
  });
});

describe("applicant status and resubmission", () => {
  it("shows each applicant their own status and what is missing", async () => {
    await actor(SNEAKY);
    const mine = (await db.query<{ v: { display_status: string; missing: string[] }[] }>("SELECT get_my_account_verification() AS v")).rows[0]!.v;
    expect(mine).toHaveLength(1);
    expect(mine[0]?.display_status).toBe("incomplete_registration");
    expect(mine[0]?.missing).toEqual(expect.arrayContaining(["profile_photo", "bio", "host_agreement"]));
    await actor(UNVERIFIED);
    expect((await db.query<{ v: { display_status: string }[] }>("SELECT get_my_account_verification() AS v")).rows[0]!.v[0]?.display_status).toBe("email_verification_pending");
    await actor(LABEL);
    expect((await db.query<{ v: { display_status: string }[] }>("SELECT get_my_account_verification() AS v")).rows[0]!.v[0]?.display_status).toBe("submitted_for_review");
  });
  it("returns a request for information to the queue once the applicant answers", async () => {
    const id = await appId(SNEAKY, "host");
    await actor(ADMIN); await decide(id, "info_requested", "Please add your experience");
    await actor(SNEAKY);
    await db.query("SELECT submit_account_application('host',$1)", [JSON.stringify({ ...hostApp, status: "approved" })]);
    expect(await status(SNEAKY, "host")).toBe("pending_review");
    expect(await roles(SNEAKY)).toEqual(["member"]);
  });
  it("only accepts host, DJ and label applications", async () => {
    await actor(LISTENER);
    await expect(db.query("SELECT submit_account_application('artist','{}')")).rejects.toThrow("does not need");
    await expect(db.query("SELECT submit_account_application('admin','{}')")).rejects.toThrow("does not need");
  });
});

describe("record labels", () => {
  it("requires an approved label application to create a label", async () => {
    await actor(LABEL);
    await expect(db.exec(`INSERT INTO labels(owner_id,name) VALUES('${uid(LABEL)}','Nova')`)).rejects.toThrow("verification");
    const id = await appId(LABEL, "label");
    await actor(ADMIN); await decide(id, "approved");
    await actor(LABEL);
    await db.exec(`INSERT INTO labels(owner_id,name) VALUES('${uid(LABEL)}','Nova')`);
  });
  it("leaves existing label owners unaffected", async () => {
    await actor(OLD_LABEL);
    await db.exec(`INSERT INTO labels(owner_id,name) VALUES('${uid(OLD_LABEL)}','Second imprint')`);
  });
});

describe("verification documents", () => {
  const read = async () => (await db.query<{ name: string }>("SELECT name FROM storage.objects WHERE bucket_id='verification-documents' ORDER BY name")).rows.map((r) => r.name);
  it("lets applicants see only their own documents", async () => {
    await actor(HOST);
    expect(await read()).toEqual([`${uid(HOST)}/host/1-id.pdf`]);
    await actor(DJ);
    expect(await read()).toEqual([]);
  });
  it("lets administrators see every document and visitors none", async () => {
    await actor(ADMIN);
    expect(await read()).toHaveLength(2);
    await actor(null);
    expect(await read()).toEqual([]);
  });
  it("blocks uploads into someone else's folder", async () => {
    await actor(DJ);
    await db.exec(`INSERT INTO storage.objects VALUES('verification-documents','${uid(DJ)}/dj/2-license.pdf')`);
    await expect(db.exec(`INSERT INTO storage.objects VALUES('verification-documents','${uid(LABEL)}/label/2-fake.pdf')`)).rejects.toThrow();
    await actor(null);
    await expect(db.exec(`INSERT INTO storage.objects VALUES('verification-documents','${uid(DJ)}/dj/3-x.pdf')`)).rejects.toThrow();
  });
});
