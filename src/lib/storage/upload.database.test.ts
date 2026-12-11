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
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;`);
  await db.exec(readFileSync("tests/fixtures/historical-migrations/0106_r2_private_upload_metadata.sql", "utf8"));
  await db.exec(readFileSync("tests/fixtures/historical-migrations/0107_require_r2_verified_byte_count.sql", "utf8"));
  await db.query(`INSERT INTO public.r2_media_uploads(id,owner_id,bucket,object_path,r2_bucket,reference,expected_size,content_type,expires_at)
    VALUES ($1,$2,'avatars',$3,'tunevioapp-vault',$4,123,'image/png',now()+interval '5 minutes')`,
    [id(10), id(1), `${id(1)}/photo.png`, `r2://avatars/${id(1)}/photo.png`]);
}, 30000);
afterAll(() => db.close());

describe.sequential("private R2 upload metadata", () => {
  it("lets owners read only their own metadata", async () => {
    await actor(1);
    expect((await db.query("SELECT expected_size FROM public.r2_media_uploads")).rows).toEqual([{ expected_size: 123 }]);
    await actor(2);
    expect((await db.query("SELECT * FROM public.r2_media_uploads")).rows).toEqual([]);
  });
  it("denies anonymous users access to upload metadata", async () => {
    await actor(null, "anon");
    await expect(db.query("SELECT * FROM public.r2_media_uploads")).rejects.toThrow("permission denied");
  });
  it("prevents clients from granting verified state or fabricating object ownership", async () => {
    await actor(1);
    await expect(db.query("UPDATE public.r2_media_uploads SET state='verified'")).rejects.toThrow("permission denied");
    await expect(db.query("DELETE FROM public.r2_media_uploads")).rejects.toThrow("permission denied");
    await expect(db.query("INSERT INTO public.r2_media_uploads(owner_id) VALUES($1)", [id(2)])).rejects.toThrow("permission denied");
  });
  it("rejects reference/path mismatches and public-bucket destinations even for a server write", async () => {
    await actor(null, "service_role");
    await expect(db.query("UPDATE public.r2_media_uploads SET r2_bucket='tunevioapp-media'")).rejects.toThrow("check constraint");
    await expect(db.query("UPDATE public.r2_media_uploads SET object_path=$1", [`${id(2)}/photo.png`])).rejects.toThrow("check constraint");
  });
  it("requires actual expected size and verification timestamp before marking an upload verified", async () => {
    await actor(null, "service_role");
    await expect(db.query("UPDATE public.r2_media_uploads SET state='verified', verified_size=null, verified_etag='etag', verified_at=now()")).rejects.toThrow("check constraint");
    await expect(db.query("UPDATE public.r2_media_uploads SET state='verified', verified_size=122, verified_etag='etag', verified_at=now()")).rejects.toThrow("check constraint");
    const result = await db.query("UPDATE public.r2_media_uploads SET state='verified', verified_size=123, verified_etag='etag', verified_at=now() RETURNING state");
    expect(result.rows).toEqual([{ state: "verified" }]);
  });
});