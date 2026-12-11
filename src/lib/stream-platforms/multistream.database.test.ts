import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

async function actor(n: number | null, role = "authenticated") {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('test.uid',$1,false)", [n === null ? "" : id(n)]);
  await db.exec(`SET ROLE ${role}`);
}

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO authenticated,anon,service_role;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
    CREATE TABLE public.streams(id uuid PRIMARY KEY, host_id uuid NOT NULL);
    CREATE TABLE public.stream_platform_connections(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, platform text NOT NULL,
      account_label text, external_account_id text, connected_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,platform),
      CONSTRAINT stream_platform_connections_platform_check CHECK(platform IN ('twitch','youtube','facebook','kick')));
    GRANT SELECT,DELETE ON public.stream_platform_connections TO authenticated;
    GRANT ALL ON public.stream_platform_connections TO service_role;
    ALTER TABLE public.stream_platform_connections ENABLE ROW LEVEL SECURITY;
    CREATE POLICY spc_owner_select ON public.stream_platform_connections FOR SELECT TO authenticated USING(auth.uid()=user_id);
    CREATE POLICY spc_owner_delete ON public.stream_platform_connections FOR DELETE TO authenticated USING(auth.uid()=user_id);
    CREATE TABLE public.stream_platform_credentials(connection_id uuid PRIMARY KEY,rtmp_url text,rtmp_key text,updated_at timestamptz NOT NULL DEFAULT now());
    REVOKE ALL ON public.stream_platform_credentials FROM PUBLIC,anon,authenticated;
    GRANT ALL ON public.stream_platform_credentials TO service_role;
    ALTER TABLE public.stream_platform_credentials ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "No client access to stream platform credentials" ON public.stream_platform_credentials FOR ALL TO anon,authenticated USING(false) WITH CHECK(false);
    CREATE TABLE public.stream_destinations(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),stream_id uuid NOT NULL,user_id uuid NOT NULL,platform text NOT NULL,
      status text NOT NULL DEFAULT 'pending',error_message text,started_at timestamptz,ended_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(stream_id,platform));
    GRANT SELECT,INSERT,UPDATE,DELETE ON public.stream_destinations TO authenticated;
    GRANT ALL ON public.stream_destinations TO service_role;
    ALTER TABLE public.stream_destinations ENABLE ROW LEVEL SECURITY;
    CREATE POLICY sd_owner_all ON public.stream_destinations FOR ALL TO authenticated USING(auth.uid()=user_id) WITH CHECK(auth.uid()=user_id);
    INSERT INTO public.streams VALUES('${id(100)}','${id(1)}'),('${id(101)}','${id(2)}');
    INSERT INTO public.stream_destinations(stream_id,user_id,platform,status) VALUES
      ('${id(100)}','${id(1)}','instagram','pending'),('${id(101)}','${id(2)}','kick','live');
    GRANT ALL ON public.stream_destinations TO anon,authenticated;
    GRANT ALL ON public.stream_platform_credentials TO anon,authenticated;`);
  await db.exec(readFileSync("tests/fixtures/historical-migrations/0104_add_instagram_x_multistream_destinations.sql", "utf8"));
  await db.exec(readFileSync("tests/fixtures/historical-migrations/0105_restrict_stream_destination_table_privileges.sql", "utf8"));
  await db.exec(`INSERT INTO public.stream_platform_connections(user_id,platform,account_label,broadcast_id,broadcast_title) VALUES
    ('${id(1)}','instagram','artist-one',null,null),('${id(1)}','x','artist-one-x','broadcast-1','Test broadcast'),
    ('${id(2)}','kick','artist-two',null,null);
    INSERT INTO public.stream_platform_credentials(connection_id,rtmp_url,rtmp_key)
      SELECT id,'rtmps://live-upload.instagram.com:443/rtmp/','owner-private-key' FROM public.stream_platform_connections WHERE user_id='${id(1)}' AND platform='instagram';`);
}, 30000);

afterAll(() => db.close());

describe.sequential("multistream destination database authorization", () => {
  it("accepts Instagram Live, Kick and X while rejecting unknown connection platforms", async () => {
    await actor(null, "service_role");
    expect((await db.query<{ platform: string }>("SELECT platform FROM public.stream_platform_connections ORDER BY platform")).rows.map((row) => row.platform)).toEqual(["instagram", "kick", "x"]);
    await expect(db.query("INSERT INTO public.stream_platform_connections(user_id,platform) VALUES($1,'unknown')", [id(1)])).rejects.toThrow("stream_platform_connections_platform_check");
  });

  it("lets an owner read only their own destinations and X broadcast setup", async () => {
    await actor(1);
    expect((await db.query("SELECT platform FROM public.stream_destinations")).rows).toEqual([{ platform: "instagram" }]);
    expect((await db.query("SELECT broadcast_id,broadcast_title FROM public.stream_platform_connections WHERE platform='x'")).rows).toEqual([{ broadcast_id: "broadcast-1", broadcast_title: "Test broadcast" }]);
  });

  it("gives anonymous and newly registered users no private destination access", async () => {
    await actor(null, "anon");
    await expect(db.query("SELECT * FROM public.stream_destinations")).rejects.toThrow("permission denied");
    await actor(3);
    expect((await db.query("SELECT * FROM public.stream_destinations")).rows).toEqual([]);
    expect((await db.query("SELECT * FROM public.stream_platform_connections")).rows).toEqual([]);
  });

  it("prevents clients from inserting, forging or deleting destination status", async () => {
    await actor(1);
    await expect(db.query("INSERT INTO public.stream_destinations(stream_id,user_id,platform) VALUES($1,$1,'kick')", [id(100)])).rejects.toThrow("permission denied");
    await expect(db.query("UPDATE public.stream_destinations SET status='live' WHERE user_id=$1", [id(1)])).rejects.toThrow("permission denied");
    await expect(db.query("DELETE FROM public.stream_destinations WHERE user_id=$1", [id(1)])).rejects.toThrow("permission denied");
  });

  it("prevents anonymous and owner clients from truncating destination history", async () => {
    await actor(null, "anon");
    await expect(db.query("TRUNCATE public.stream_destinations")).rejects.toThrow("permission denied");
    await actor(1);
    await expect(db.query("TRUNCATE public.stream_destinations")).rejects.toThrow("permission denied");
  });

  it("never exposes stream keys to owner, other user or anonymous clients", async () => {
    for (const [user, role] of [[1, "authenticated"], [2, "authenticated"], [null, "anon"]] as const) {
      await actor(user, role);
      await expect(db.query("SELECT rtmp_key FROM public.stream_platform_credentials")).rejects.toThrow("permission denied");
    }
  });

  it("retains privileged server output status updates without revealing credentials", async () => {
    await actor(null, "service_role");
    const result = await db.query("UPDATE public.stream_destinations SET status='live',egress_id='egress_test' WHERE user_id=$1 RETURNING platform,status,egress_id", [id(1)]);
    expect(result.rows).toEqual([{ platform: "instagram", status: "live", egress_id: "egress_test" }]);
    expect(result.rows[0]).not.toHaveProperty("rtmp_key");
  });
});
