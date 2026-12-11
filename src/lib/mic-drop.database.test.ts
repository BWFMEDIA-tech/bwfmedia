import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
const db = new PGlite();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
async function actor(n: number | null, role = "authenticated") {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.uid',$1,false),set_config('test.role',$2,false)", [
    n ? id(n) : "",
    role,
  ]);
  await db.exec(`SET ROLE ${role}`);
}
beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated;CREATE ROLE anon;CREATE ROLE service_role BYPASSRLS;CREATE SCHEMA auth;GRANT USAGE ON SCHEMA auth TO authenticated,anon,service_role;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT current_setting('test.role',true) $$;
 CREATE FUNCTION has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT ($1='${id(3)}' AND $2='admin') OR ($1 IN ('${id(1)}','${id(2)}') AND $2='artist') $$;
 CREATE TABLE events(id uuid PRIMARY KEY,title text,starts_at timestamptz,status text,location text);
 CREATE TABLE play_tracks(id uuid PRIMARY KEY,artist_user_id uuid,title text,cover_url text);
 CREATE TABLE block_bookings(id uuid PRIMARY KEY,user_id uuid,shoot_type text,location text,preferred_date date,preferred_time text,package_id text,amount_cents integer,status text,paid_at timestamptz,stripe_session_id text,stripe_payment_intent_id text,amount_paid_cents integer,created_at timestamptz DEFAULT now());
 GRANT SELECT,INSERT,UPDATE ON events,block_bookings TO authenticated;GRANT ALL ON events,block_bookings,play_tracks TO service_role;
 ALTER TABLE block_bookings ENABLE ROW LEVEL SECURITY;
 CREATE POLICY own_read ON block_bookings FOR SELECT TO authenticated USING(user_id=auth.uid() OR has_role(auth.uid(),'admin'));
 CREATE POLICY own_insert ON block_bookings FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid());
 CREATE POLICY admin_update ON block_bookings FOR UPDATE TO authenticated USING(has_role(auth.uid(),'admin'));
 INSERT INTO play_tracks VALUES('${id(10)}','${id(1)}','Owned song','own-cover'),('${id(11)}','${id(2)}','Private song','private-cover');`);
  await db.exec(readFileSync("tests/fixtures/historical-migrations/0102_mic_drop_existing_bookings.sql", "utf8"));
  await db.exec(
    readFileSync("tests/fixtures/historical-migrations/0103_mic_drop_duplicate_checkout_guard.sql", "utf8"),
  );
  await actor(3);
  await db.exec(
    `INSERT INTO events VALUES('${id(20)}','Real test event','2099-12-09T00:00:00Z','scheduled','Studio',true,'America/Chicago')`,
  );
}, 30000);
afterAll(() => db.close());
async function insert(
  n: number,
  track = 10,
  pkg = "mic_drop_150",
  amount = 15000,
  env = "sandbox",
) {
  return db.exec(
    `INSERT INTO block_bookings(id,user_id,mic_drop_event_id,mic_drop_track_id,package_id,amount_cents,status,mic_drop_environment,preferred_date,preferred_time) VALUES('${id(n)}','${id(1)}','${id(20)}','${id(track)}','${pkg}',${amount},'pending','${env}','2099-01-01','artist-picked')`,
  );
}
describe.sequential("Mic Drop database authorization", () => {
  it("artists cannot preset event schedules", async () => {
    await actor(1);
    await expect(
      db.exec(`UPDATE events SET starts_at='2099-01-01' WHERE id='${id(20)}'`),
    ).rejects.toThrow("Only administrators");
  });
  it("artists must select their own profile song", async () => {
    await actor(1);
    await expect(insert(30, 11)).rejects.toThrow("own profile");
  });
  it("database rejects a forged $150 package price", async () => {
    await actor(1);
    await expect(insert(31, 10, "mic_drop_150", 1)).rejects.toThrow("Invalid Mic Drop");
  });
  it("database rejects a forged $300 package price", async () => {
    await actor(1);
    await expect(insert(32, 10, "mic_drop_300", 15000)).rejects.toThrow("Invalid Mic Drop");
  });
  it("database overwrites artist dates with admin Central Time", async () => {
    await actor(1);
    await insert(33);
    const result = await db.query(
      "SELECT preferred_date::text,preferred_time,mic_drop_song_title FROM block_bookings",
    );
    expect(result.rows).toEqual([
      {
        preferred_date: "2099-12-08",
        preferred_time: "18:00 America/Chicago",
        mic_drop_song_title: "Owned song",
      },
    ]);
  });
  it("duplicate pending checkouts are prevented", async () => {
    await actor(1);
    await expect(insert(34)).rejects.toThrow("duplicate key");
  });
  it("another artist cannot read booking details", async () => {
    await actor(2);
    expect((await db.query("SELECT id FROM block_bookings")).rows).toEqual([]);
  });
  it("anonymous visitors cannot read private bookings", async () => {
    await actor(null, "anon");
    await expect(db.query("SELECT id FROM block_bookings")).rejects.toThrow("permission denied");
  });
  it("administrators may read bookings but cannot forge paid status", async () => {
    await actor(3);
    expect((await db.query("SELECT id FROM block_bookings")).rows).toHaveLength(1);
    await expect(
      db.exec(`UPDATE block_bookings SET status='confirmed' WHERE id='${id(33)}'`),
    ).rejects.toThrow("Payment updates require verification");
  });
  it("verified service payment can confirm without changing schedule", async () => {
    await actor(null, "service_role");
    await db.exec(
      `UPDATE block_bookings SET status='confirmed',paid_at=now(),amount_paid_cents=15000 WHERE id='${id(33)}'`,
    );
    expect((await db.query("SELECT status,preferred_time FROM block_bookings")).rows).toEqual([
      { status: "confirmed", preferred_time: "18:00 America/Chicago" },
    ]);
  });
  it("paid booking ownership and price remain immutable", async () => {
    await actor(null, "service_role");
    await expect(
      db.exec(`UPDATE block_bookings SET amount_cents=1 WHERE id='${id(33)}'`),
    ).rejects.toThrow("immutable");
  });
});
