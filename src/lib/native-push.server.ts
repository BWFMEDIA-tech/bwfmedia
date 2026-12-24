import { createServerOnlyFn } from "@tanstack/react-start";
import { importPKCS8, SignJWT } from "jose";
import { appBadgeCount } from "./app-badge";
import { pushAllowed, pushLink } from "./web-push";

export function nativePushPayload(n: { title: string; body: string | null; link: string | null; id: string }, unread: number) {
  return { aps: { alert: { title: n.title.slice(0, 120), body: n.body?.slice(0, 250) ?? "" }, sound: "default", badge: appBadgeCount(unread) }, id: n.id, link: pushLink(n.link) };
}

export const apnsConfig = createServerOnlyFn(() => {
  const key = process.env["APNS_PRIVATE_KEY"];
  const keyId = process.env["APNS_KEY_ID"];
  const teamId = process.env["APNS_TEAM_ID"];
  return key && keyId && teamId ? { key, keyId, teamId } : null;
});

export const deliverNativeInboxPush = createServerOnlyFn(async (notificationId: string) => {
  const config = apnsConfig();
  if (!config) return { accepted: 0, failed: 0, queued: 0, configured: false };
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: n, error } = await db.from("notifications").select("id,user_id,type,title,body,link").eq("id", notificationId).maybeSingle();
  if (error || !n) throw new Error("Notification unavailable");
  const { data: prefs, error: prefError } = await db.from("notification_preferences").select("push,live_alerts,battle_alerts,message_alerts,follower_alerts,music_alerts").eq("user_id", n.user_id).maybeSingle();
  if (prefError) throw new Error("Notification preferences unavailable");
  if (!pushAllowed(n.type, prefs)) return { accepted: 0, failed: 0, queued: 0, configured: true };
  const { data: devices, error: devicesError } = await db.from("native_push_devices").select("id,token").eq("user_id", n.user_id).eq("enabled", true).order("created_at", { ascending: false }).limit(100);
  if (devicesError) throw new Error("Devices unavailable");
  const { count, error: countError } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", n.user_id).is("read_at", null);
  if (countError || count === null) throw new Error("Unread count unavailable");
  const key = await importPKCS8(config.key.replace(/\\n/g, "\n"), "ES256");
  const jwt = await new SignJWT({}).setProtectedHeader({ alg: "ES256", kid: config.keyId }).setIssuer(config.teamId).setIssuedAt().sign(key);
  let accepted = 0, failed = 0, queued = 0;
  // TestFlight and App Store always use production APNs, not the sandbox host.
  for (const device of devices ?? []) {
    const { error: claimError } = await db.from("native_push_deliveries").insert({ notification_id: n.id, device_id: device.id });
    if (claimError) {
      if (claimError.code !== "23505") throw new Error("Couldn't claim Apple delivery");
      const { data: prior } = await db.from("native_push_deliveries").select("status").eq("notification_id", n.id).eq("device_id", device.id).maybeSingle();
      if (prior?.status === "sent") accepted++;
      else if (prior?.status === "sending") queued++;
      else failed++;
      continue;
    }
    let code: number | null = null;
    let status: "sent" | "failed" | "expired" = "failed";
    try {
      const response = await fetch(`https://api.push.apple.com/3/device/${device.token}`, { method: "POST", headers: { authorization: `bearer ${jwt}`, "apns-topic": "com.tunevio.app", "apns-push-type": "alert", "apns-priority": "10", "apns-collapse-id": n.id, "content-type": "application/json" }, body: JSON.stringify(nativePushPayload(n, count)), signal: AbortSignal.timeout(10000) });
      code = response.status;
      if (response.ok) { status = "sent"; accepted++; }
      else {
        failed++;
        const result: unknown = await response.json().catch(() => null);
        const reason = result && typeof result === "object" && "reason" in result ? result.reason : null;
        if (response.status === 410 || reason === "BadDeviceToken" || reason === "Unregistered") {
          status = "expired";
          await db.from("native_push_devices").update({ enabled: false }).eq("id", device.id).eq("token", device.token);
        }
      }
    } catch { failed++; }
    const { error: recordError } = await db.from("native_push_deliveries").update({ status, response_code: code, finished_at: new Date().toISOString() }).eq("notification_id", n.id).eq("device_id", device.id);
    if (recordError) throw new Error("Couldn't record Apple delivery status");
  }
  return { accepted, failed, queued, configured: true };
});