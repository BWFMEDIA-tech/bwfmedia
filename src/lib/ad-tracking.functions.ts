import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { artistSignupEventId, serverPermitsAds } from "@/lib/ad-permission";

const META_PIXEL_ID = "1985666725739798";
const META_EVENTS_URL = `https://connector-gateway.lovable.dev/meta_ads/v26.0/${META_PIXEL_ID}/events`;
/** Only a sign-up that just happened is reported, so the endpoint cannot replay old accounts. */
const SIGNUP_WINDOW_MS = 30 * 60 * 1000;

const input = z.object({
  userId: z.string().uuid(),
  eventSourceUrl: z.string().url().max(500),
  fbp: z.string().regex(/^fb\.\d\.\d+\.\d+$/).optional(),
  fbc: z.string().regex(/^fb\.\d\.\d+\.[\w-]{1,500}$/).optional(),
});

/**
 * Server copy of the artist sign-up report for Meta. It recovers permitted events the
 * browser missed; it never sends for visitors the permission rule excludes.
 */
export const reportArtistSignupToMeta = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => input.parse(data))
  .handler(async ({ data }): Promise<{ sent: boolean }> => {
    const permitted = serverPermitsAds({
      country: getRequestHeader("cf-ipcountry"),
      globalPrivacyControl: getRequestHeader("sec-gpc") === "1",
    });
    if (!permitted) return { sent: false };

    const userAgent = getRequestHeader("user-agent");
    const lovableKey = process.env["LOVABLE_API_KEY"];
    const metaKey = process.env["META_ADS_API_KEY"];
    if (!userAgent || !lovableKey || !metaKey) return { sent: false };

    let sourceHost: string;
    try { sourceHost = new URL(data.eventSourceUrl).hostname; } catch { return { sent: false }; }
    if (sourceHost !== "tunevio.com" && !sourceHost.endsWith(".tunevio.com")) return { sent: false };

    // The account itself is the confirmation: it must exist, be new and have asked for artist access.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: found, error } = await supabaseAdmin.auth.admin.getUserById(data.userId);
    const user = found?.user;
    if (error || !user) return { sent: false };
    const createdAt = Date.parse(user.created_at);
    if (!Number.isFinite(createdAt) || Date.now() - createdAt > SIGNUP_WINDOW_MS) return { sent: false };
    if ((user.user_metadata as Record<string, unknown> | null)?.["role"] !== "artist") return { sent: false };

    const userData: Record<string, string> = { client_user_agent: userAgent };
    const ip = getRequestHeader("cf-connecting-ip");
    if (ip) userData["client_ip_address"] = ip;
    if (data.fbp) userData["fbp"] = data.fbp;
    if (data.fbc) userData["fbc"] = data.fbc;

    try {
      const response = await fetch(META_EVENTS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${lovableKey}`,
          "X-Connection-Api-Key": metaKey,
        },
        body: JSON.stringify({
          partner_agent: "lovable",
          data: [{
            event_name: "CompleteRegistration",
            event_time: Math.floor(createdAt / 1000),
            action_source: "website",
            event_source_url: data.eventSourceUrl,
            event_id: artistSignupEventId(user.id),
            user_data: userData,
          }],
        }),
      });
      if (!response.ok) {
        console.error(`Meta sign-up report failed [${response.status}]: ${await response.text()}`);
        return { sent: false };
      }
      return { sent: true };
    } catch (error) {
      console.error("Meta sign-up report failed", error);
      return { sent: false };
    }
  });
