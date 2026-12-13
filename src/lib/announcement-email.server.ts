// Emails an announcement to members through Resend (gateway-backed connector).
import logoAsset from "@/assets/tunevio-email-logo.png.asset.json";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
// Must be an address on a domain verified in the Resend account.
export const ANNOUNCEMENT_FROM = "TUNEVIO <announcements@tunevio.com>";
const SITE = "https://tunevio.com";
const LOGO_URL = SITE + logoAsset.url;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

export function announcementHtml(a: { kind: "update" | "event"; title: string; body?: string; link?: string; mediaUrl?: string; mediaType?: "image" | "video" }) {
  const href = a.link ? SITE + a.link : SITE;
  return `<div style="background:#ffffff;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;padding:24px 12px">
  <div style="max-width:560px;margin:0 auto;border:1px solid #dfe5ee;border-radius:14px;overflow:hidden">
    <div style="background:#000000;padding:22px 24px 18px;text-align:center"><a href="${SITE}"><img src="${LOGO_URL}" width="180" height="60" alt="Tunevio" style="display:inline-block;border:0"></a></div>
    <div style="height:4px;line-height:4px;font-size:1px;background:#0000FF;background-image:linear-gradient(90deg,#00C8FF,#0000FF)">&nbsp;</div>
    <div style="padding:30px 28px 26px">
    <p style="color:#0000FF;font-weight:bold;letter-spacing:2px;font-size:11px;margin:0 0 10px">TUNEVIO ${a.kind === "event" ? "EVENT" : "UPDATE"}</p>
    <h1 style="color:#05070d;font-size:24px;line-height:1.25;margin:0 0 16px">${esc(a.title)}</h1>
    ${a.body ? `<p style="color:#374151;font-size:15px;line-height:1.6">${esc(a.body).replace(/\n/g, "<br>")}</p>` : ""}
    ${a.mediaUrl && a.mediaType === "image" ? `<img src="${esc(a.mediaUrl)}" alt="" style="width:100%;border-radius:8px;margin:8px 0 16px">` : ""}
    ${a.mediaUrl && a.mediaType === "video" ? `<p><a href="${esc(a.mediaUrl)}" style="color:#0000FF;font-weight:bold">&#9654; Watch the video</a></p>` : ""}
    <p style="text-align:center;margin:26px 0 6px"><a href="${esc(href)}" style="display:inline-block;background:#0000FF;background-image:linear-gradient(135deg,#00C8FF,#0000FF);color:#ffffff;padding:13px 26px;border-radius:10px;text-decoration:none;font-weight:bold;font-size:14px">Open Tunevio</a></p>
    <p style="color:#8a93a3;font-size:12px;line-height:1.5;margin:26px 0 0">You're receiving this because you have a Tunevio account. Turn off email alerts any time in <a href="${SITE}/settings/notifications" style="color:#0000FF">notification settings</a>.</p>
    </div>
    <div style="background:#000000;padding:18px 24px;text-align:center"><p style="color:#C7CCD6;font-size:12px;font-weight:bold;letter-spacing:4px;margin:0 0 4px">TUNEVIO</p><a href="${SITE}" style="color:#00C8FF;font-size:12px;text-decoration:none">tunevio.com</a></div>
  </div></div>`;
}

/** Sends one email per recipient (no shared To lines), 100 per batch call. */
export async function emailAnnouncement(
  emails: string[],
  a: { kind: "update" | "event"; title: string; body?: string; link?: string; mediaUrl?: string; mediaType?: "image" | "video" },
) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) throw new Error("Email service is not connected");
  const html = announcementHtml(a);
  const subject = a.kind === "event" ? `Event: ${a.title}` : a.title;
  let sent = 0;
  const errors: string[] = [];
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100).map((to) => ({ from: ANNOUNCEMENT_FROM, to: [to], subject, html }));
    const res = await fetch(`${GATEWAY_URL}/emails/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": resendKey },
      body: JSON.stringify(batch),
    });
    if (!res.ok) {
      const t = await res.text();
      console.error(`[announcement-email] ${res.status}: ${t}`);
      errors.push(/not verified/i.test(t) ? "tunevio.com isn't verified in Resend yet. Add and verify it at resend.com/domains, then emails will send." : `Email service error (${res.status}).`);
      continue;
    }
    sent += batch.length;
  }
  return { sent, error: errors[0] ?? null };
}
