import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { checkSongUploadAllowance } from "@/lib/profile-track-upload";
import { parseVideoUploadAllowance } from "@/lib/video-upload-allowance";
import { authorizeMediaUpload, mediaUploadInput, uploadReference, verifyUploadedMetadata } from "./upload-policy";
import { parseR2Reference } from "./media-reference";

const uploadIdInput = z.object({ uploadId: z.string().uuid() });

/** Private staging only. Existing catalog/screens are not switched by these endpoints. */
export const prepareR2Upload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => mediaUploadInput.parse(input))
  .handler(async ({ data, context }) => {
    await authorizeMediaUpload(data, {
      hasRole: async (role) => {
        const result = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: role });
        if (result.error) throw new Error("Unable to check upload access.");
        return result.data === true;
      },
      checkSongs: () => checkSongUploadAllowance(context.supabase),
      checkVideos: async () => {
        const result = await context.supabase.rpc("get_video_upload_allowance");
        if (result.error) throw new Error("Unable to check video allowance.");
        if (parseVideoUploadAllowance(result.data).remaining === 0) throw new Error("You have reached your 2-video monthly upload limit.");
      },
      canManageEvents: async () => {
        const result = await context.supabase.rpc("can_manage_profile_events");
        if (result.error) throw new Error("Unable to check event access.");
        return result.data === true;
      },
    });
    const { R2Storage, r2ConfigFromEnvironment } = await import("./r2.server");
    const storage = new R2Storage(r2ConfigFromEnvironment(process.env, "private-media"));
    const uploadId = crypto.randomUUID();
    const object = uploadReference(data, context.userId, uploadId);
    const reference = `r2://${object.bucket}/${object.path}`;
    let url: string;
    try {
      url = await storage.signAuthorizedUpload(object, data.contentType, data.size);
    } catch {
      console.error("[R2 upload] Private upload signing unavailable");
      throw new Error("Media storage is unavailable. No file was sent to legacy storage. Please retry.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const inserted = await supabaseAdmin.from("r2_media_uploads").insert({
      id: uploadId, owner_id: context.userId, bucket: data.bucket, object_path: object.path,
      r2_bucket: storageConfigBucket(), reference, expected_size: data.size, content_type: data.contentType,
      expires_at: new Date(Date.now() + 300000).toISOString(),
    });
    if (inserted.error) throw new Error("Unable to prepare your upload. Please retry.");
    return { uploadId, reference, url, headers: { "Content-Type": data.contentType, "If-None-Match": "*" }, expiresIn: 300 };
  });

// Configuration is read at call time, never at module initialization.
function storageConfigBucket(): string {
  const bucket = process.env["R2_PRIVATE_BUCKET_NAME"];
  if (!bucket) throw new Error("Private media storage is not configured.");
  return bucket;
}

export const finishR2Upload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => uploadIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.from("r2_media_uploads").select("*")
      .eq("id", data.uploadId).eq("owner_id", context.userId).maybeSingle();
    const row = result.data;
    if (result.error || !row || row.state === "discarded") throw new Error("Upload is unavailable.");
    if (row.state === "pending" && Date.parse(row.expires_at) <= Date.now()) throw new Error("This upload expired. Please upload the file again.");
    const reference = parseR2Reference(row.reference);
    if (!reference) throw new Error("Upload is unavailable.");
    const { R2Storage, r2ConfigFromEnvironment } = await import("./r2.server");
    const config = r2ConfigFromEnvironment(process.env, "private-media");
    if (config.bucketName !== row.r2_bucket) throw new Error("Upload storage configuration changed. Please retry.");
    const storage = new R2Storage(config);
    try {
      const metadata = await storage.inspectAuthorizedObject(reference);
      try {
        verifyUploadedMetadata({ size: row.expected_size, contentType: row.content_type }, metadata);
      } catch (mismatch) {
        // A file that is not the one that was approved is removed, never left in staging.
        const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
        await admin.from("r2_media_uploads").update({ state: "discarded" }).eq("id", row.id).eq("owner_id", context.userId);
        await storage.deleteAuthorizedObject(reference).catch(() => console.error("[R2 upload] Rejected staging object cleanup needs retry"));
        throw mismatch;
      }
      if (!metadata.etag) throw new Error("Unable to verify uploaded file.");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const updated = await supabaseAdmin.from("r2_media_uploads").update({
        state: "verified", verified_size: metadata.size, verified_etag: metadata.etag,
        verified_at: new Date().toISOString(),
      }).eq("id", row.id).eq("owner_id", context.userId).in("state", ["pending", "verified"]).select("id").maybeSingle();
      if (updated.error || !updated.data) throw new Error("Upload is unavailable.");
      return { uploadId: row.id, reference: row.reference, previewUrl: await storage.signAuthorizedRead(reference), size: metadata.size };
    } catch {
      console.error("[R2 upload] Uploaded file could not be verified");
      throw new Error("Uploaded file verification failed. No catalog record was changed. Please retry.");
    }
  });

export const discardR2Upload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => uploadIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.from("r2_media_uploads").select("reference,r2_bucket,state")
      .eq("id", data.uploadId).eq("owner_id", context.userId).maybeSingle();
    if (result.error || !result.data) throw new Error("Upload is unavailable.");
    const row = result.data;
    // A prior failed delete leaves a tombstone; a retry still attempts cleanup.
    const reference = parseR2Reference(row.reference);
    if (!reference) throw new Error("Upload is unavailable.");
    const { R2Storage, r2ConfigFromEnvironment } = await import("./r2.server");
    const config = r2ConfigFromEnvironment(process.env, "private-media");
    if (config.bucketName !== row.r2_bucket) throw new Error("Upload storage configuration changed.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const updated = await supabaseAdmin.from("r2_media_uploads").update({ state: "discarded" })
      .eq("id", data.uploadId).eq("owner_id", context.userId);
    if (updated.error) throw new Error("Unable to discard upload.");
    try {
      await new R2Storage(config).deleteAuthorizedObject(reference);
    } catch {
      console.error("[R2 upload] Discarded staging object cleanup needs retry");
      // Retain a tombstone and permit a future cleanup retry, never restore access.
      throw new Error("Upload discarded, but file cleanup needs a retry.");
    }
    return { discarded: true };
  });