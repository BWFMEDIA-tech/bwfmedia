import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const deviceInput = z.object({ token: z.string().regex(/^[a-fA-F0-9]{64,200}$/), enabled: z.boolean(), deviceId: z.string().uuid().optional() });
export const saveNativePushDevice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(input => deviceInput.parse(input)).handler(async ({ data, context }) => {
    const token = data.token.toLowerCase();
    const query = data.deviceId
      ? context.supabase.from("native_push_devices").update({ token, enabled: data.enabled }).eq("id", data.deviceId).eq("user_id", context.userId)
      : context.supabase.from("native_push_devices").upsert({ user_id: context.userId, token, enabled: data.enabled }, { onConflict: "token" });
    const { data: device, error } = await query.select("id").maybeSingle();
    if (error) throw new Error("Couldn't save this iPhone notification connection. Sign out of its previous Tunevio account first.");
    if (!device) throw new Error("This iPhone connection is no longer available. Enable notifications again.");
    return { ok: true, deviceId: device.id };
  });

// Launch refresh never changes opt-in state, including a concurrent Settings disable.
export const refreshNativePushDevice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ token: deviceInput.shape.token, deviceId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("native_push_devices").update({ token: data.token.toLowerCase() }).eq("id", data.deviceId).eq("user_id", context.userId).eq("enabled", true);
    if (error) throw new Error("Couldn't refresh this iPhone notification connection.");
    return { ok: true };
  });

export const sendNativePushTest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(input => z.object({ token: deviceInput.shape.token }).parse(input)).handler(async ({ data, context }) => {
    const { data: device } = await context.supabase.from("native_push_devices").select("id").eq("user_id", context.userId).eq("token", data.token.toLowerCase()).eq("enabled", true).maybeSingle();
    if (!device) throw new Error("Enable notifications on this iPhone first.");
    const { apnsConfig, deliverNativeInboxPush } = await import("./native-push.server");
    if (!apnsConfig()) throw new Error("Apple push credentials have not been configured yet.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: rate, error: rateError } = await db.rpc("check_rate_limit", { _bucket_key: context.userId, _action: "push_test", _max_hits: 3, _window_secs: 3600 });
    if (rateError || !rate?.[0]?.allowed) throw new Error("Please wait before sending another test.");
    const { data: n, error } = await db.from("notifications").insert({ user_id: context.userId, type: "push_test", title: "TUNEVIO notification test", body: "Your iPhone is connected to Tunevio notifications.", link: "/settings/notifications" }).select("id").single();
    if (error || !n) throw new Error("Couldn't create a test notification.");
    return deliverNativeInboxPush(n.id);
  });