/** Shared rules for the Notification Command Center: sections, date groups and search. */

export type NotificationSection = "all" | "live" | "announcements" | "system";
export type NotificationKind = "live" | "announcement" | "activity" | "system";
export type NotificationGroupId = "today" | "yesterday" | "earlier";

export const NOTIFICATION_PAGE_SIZE = 30;

const SYSTEM_PREFIXES = [
  "security", "account", "subscription", "payment", "billing", "payout",
  "maintenance", "system", "order", "store_order", "nfc_order", "push_test",
] as const;

export function notificationKind(type: string): NotificationKind {
  if (type.startsWith("live")) return "live";
  if (type.startsWith("announcement")) return "announcement";
  if (SYSTEM_PREFIXES.some((prefix) => type.startsWith(prefix))) return "system";
  return "activity";
}

/** PostgREST `or` filter matching the same rows notificationKind calls "system". */
export const SYSTEM_TYPE_FILTER = SYSTEM_PREFIXES.map((prefix) => `type.like.${prefix}%`).join(",");

export function matchesSection(type: string, section: NotificationSection): boolean {
  if (section === "all") return true;
  const kind = notificationKind(type);
  if (section === "live") return kind === "live";
  if (section === "announcements") return kind === "announcement";
  return kind === "system";
}

function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Buckets by the viewer's local calendar day. */
export function notificationGroup(createdAt: string, now: Date = new Date()): NotificationGroupId {
  const created = dayStart(new Date(createdAt));
  const today = dayStart(now);
  if (created >= today) return "today";
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  return created >= yesterday ? "yesterday" : "earlier";
}

export function groupNotifications<T extends { created_at: string }>(items: T[], now: Date = new Date()) {
  const groups: Record<NotificationGroupId, T[]> = { today: [], yesterday: [], earlier: [] };
  for (const item of items) groups[notificationGroup(item.created_at, now)].push(item);
  return groups;
}

/** Strips characters that have meaning inside a PostgREST filter so a search can never alter the query. */
export function cleanSearchTerm(raw: string): string {
  return raw.replace(/[,()%*\\"'.:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

export function matchesSearch(item: { title: string; body: string | null }, term: string): boolean {
  const needle = cleanSearchTerm(term).toLowerCase();
  if (!needle) return true;
  return item.title.toLowerCase().includes(needle) || (item.body ?? "").toLowerCase().includes(needle);
}

export function formatNotificationTime(createdAt: string, now: Date = new Date()): string {
  const date = new Date(createdAt);
  const group = notificationGroup(createdAt, now);
  const time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (group === "today") {
    const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    return time;
  }
  if (group === "yesterday") return time;
  return `${date.toLocaleDateString([], { month: "short", day: "numeric" })} · ${time}`;
}
