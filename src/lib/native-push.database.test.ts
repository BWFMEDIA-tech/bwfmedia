import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const owner = "00000000-0000-4000-8000-000000000001";
const stranger = "00000000-0000-4000-8000-000000000002";
const token = "ab".repeat(32);
async function actor(uid: string | null) {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.uid',$1,false)", [uid ?? ""]);
  await db.exec(uid ? "SET ROLE authenticated" : "SET ROLE anon");
}
beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated,anon;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid());`);
  await db.exec(readFileSync("drizzle/migrations/0078_native_iphone_push.sql", "utf8"));
  await actor(owner);
  await db.query("INSERT INTO native_push_devices(user_id,token) VALUES($1,$2)", [owner, token]);
}, 30000);
afterAll(async () => { await db.close(); });
describe("private iPhone notification connections", () => {
  it("lets owners read their own device", async () => {
    await actor(owner);
    expect((await db.query("SELECT token FROM native_push_devices")).rows).toHaveLength(1);
  });
  it("hides devices from other members", async () => {
    await actor(stranger);
    expect((await db.query("SELECT token FROM native_push_devices")).rows).toHaveLength(0);
  });
  it("blocks other members altering the connection", async () => {
    await actor(stranger);
    expect((await db.query("UPDATE native_push_devices SET enabled=false WHERE token=$1 RETURNING id", [token])).rows).toHaveLength(0);
    await expect(db.query("INSERT INTO native_push_devices(user_id,token) VALUES($1,$2)", [owner, "cd".repeat(32)])).rejects.toThrow();
  });
  it("blocks anonymous reads and writes", async () => {
    await actor(null);
    await expect(db.query("SELECT * FROM native_push_devices")).rejects.toThrow("permission denied");
    await expect(db.query("INSERT INTO native_push_devices(user_id,token) VALUES($1,$2)", [stranger, "cd".repeat(32)])).rejects.toThrow("permission denied");
  });
  it("does not let members claim or inspect Apple delivery records", async () => {
    await actor(owner);
    await expect(db.query("SELECT * FROM native_push_deliveries")).rejects.toThrow("permission denied");
    await expect(db.query("INSERT INTO native_push_deliveries(notification_id,device_id) VALUES(gen_random_uuid(),gen_random_uuid())")).rejects.toThrow("permission denied");
  });
  it("owners can disable and delete their device", async () => {
    await actor(owner);
    expect((await db.query<{ enabled: boolean }>("UPDATE native_push_devices SET enabled=false WHERE token=$1 RETURNING enabled", [token])).rows[0]?.enabled).toBe(false);
    expect((await db.query("DELETE FROM native_push_devices WHERE token=$1 RETURNING id", [token])).rows).toHaveLength(1);
  });
});