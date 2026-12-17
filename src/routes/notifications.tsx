import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bell, CalendarDays, CheckCheck, ChevronDown, ChevronRight, Clapperboard, Megaphone, MessageCircle,
  MessageSquare, Music2, Package, Radio, Search, Settings, ShieldCheck, SlidersHorizontal, Swords,
  Trash2, Trophy, UserPlus, X, type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  NOTIFICATION_PAGE_SIZE, SYSTEM_TYPE_FILTER, cleanSearchTerm, formatNotificationTime, groupNotifications,
  matchesSearch, matchesSection, notificationKind, type NotificationGroupId, type NotificationSection,
} from "@/lib/notification-center";
import tunevioLogo from "@/assets/tunevio-icon.png.asset.json";

type Notif = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  media_url?: string | null;
  media_type?: string | null;
  created_at: string;
};

const COLUMNS = "id, type, title, body, link, read_at, created_at, media_url, media_type";

const SECTIONS: { id: NotificationSection; label: string; short: string; icon: LucideIcon }[] = [
  { id: "all", label: "Notifications", short: "Everything", icon: Bell },
  { id: "live", label: "Live activity", short: "Live", icon: Radio },
  { id: "announcements", label: "Announcements", short: "Announcements", icon: Megaphone },
  { id: "system", label: "System updates", short: "System", icon: ShieldCheck },
];

const GROUPS: { id: NotificationGroupId; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "earlier", label: "Earlier" },
];

function iconFor(type: string): LucideIcon {
  if (type.startsWith("live")) return Radio;
  if (type === "announcement_event") return CalendarDays;
  if (type.startsWith("announcement")) return Megaphone;
  if (type === "battle_result") return Trophy;
  if (type.startsWith("battle") || type.startsWith("freestyle")) return Swords;
  if (type === "new_music") return Music2;
  if (type === "new_follower") return UserPlus;
  if (type === "direct_message") return MessageSquare;
  if (type === "video_comment") return MessageCircle;
  if (type.startsWith("video")) return Clapperboard;
  if (type.includes("order")) return Package;
  if (notificationKind(type) === "system") return ShieldCheck;
  return Bell;
}

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — Tunevio" },
      { name: "description", content: "Live alerts, mentions, and activity across Tunevio." },
      { property: "og:title", content: "Notifications — Tunevio" },
      { property: "og:description", content: "Live alerts, mentions, and activity across Tunevio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotificationsPage,
});

/** Applies the signed-in user, section and search to a notifications query. */
function scoped(query: any, uid: string, section: NotificationSection, term: string): any {
  let q = query.eq("user_id", uid);
  if (section === "live") q = q.like("type", "live%");
  else if (section === "announcements") q = q.like("type", "announcement%");
  else if (section === "system") q = q.or(SYSTEM_TYPE_FILTER);
  if (term) q = q.or(`title.ilike."%${term}%",body.ilike."%${term}%"`);
  return q;
}

function NotificationsPage() {
  const auth = useAuth();
  const nav = useNavigate();
  const uid = auth.user?.id;

  const [section, setSection] = useState<NotificationSection>("all");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [counts, setCounts] = useState({ total: 0, unread: 0 });
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [collapsed, setCollapsed] = useState<Record<NotificationGroupId, boolean>>({ today: false, yesterday: false, earlier: false });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filters = useRef({ section, unreadOnly, search });
  filters.current = { section, unreadOnly, search };
  const requestId = useRef(0);
  const countTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!auth.loading && !auth.isAuthenticated) nav({ to: "/login" });
  }, [auth.loading, auth.isAuthenticated, nav]);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(cleanSearchTerm(searchInput)), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const refreshCounts = useCallback(async () => {
    if (!uid) return;
    const { section: s, search: term } = filters.current;
    const head = () => scoped(supabase.from("notifications").select("id", { count: "exact", head: true }), uid, s, term);
    const [total, unread] = await Promise.all([head(), head().is("read_at", null)]);
    const now = filters.current;
    if (now.section !== s || now.search !== term) return;
    setCounts({ total: total.count ?? 0, unread: unread.count ?? 0 });
  }, [uid]);

  const scheduleCounts = useCallback(() => {
    if (countTimer.current) clearTimeout(countTimer.current);
    countTimer.current = setTimeout(() => { void refreshCounts(); }, 400);
  }, [refreshCounts]);

  const loadPage = useCallback(async (before?: string) => {
    if (!uid) return;
    const id = ++requestId.current;
    const { section: s, unreadOnly: onlyUnread, search: term } = filters.current;
    let query = scoped(supabase.from("notifications").select(COLUMNS), uid, s, term);
    if (onlyUnread) query = query.is("read_at", null);
    if (before) query = query.lt("created_at", before);
    const { data, error } = await query.order("created_at", { ascending: false }).limit(NOTIFICATION_PAGE_SIZE);
    if (id !== requestId.current) return;
    if (error) toast.error("Couldn't load notifications. Please try again.");
    const rows = (data ?? []) as Notif[];
    setHasMore(rows.length === NOTIFICATION_PAGE_SIZE);
    setItems((prev) => {
      if (!before) return rows;
      const seen = new Set(prev.map((n) => n.id));
      return [...prev, ...rows.filter((n) => !seen.has(n.id))];
    });
    setLoading(false);
    setLoadingMore(false);
  }, [uid]);

  // First page and counts whenever the section, tab or search changes.
  useEffect(() => {
    if (!uid) return;
    setLoading(true);
    setExpanded({});
    void loadPage();
    void refreshCounts();
  }, [uid, section, unreadOnly, search, loadPage, refreshCounts]);

  // One realtime subscription per visit; changes are patched in place instead of reloading the list.
  useEffect(() => {
    if (!uid) return;
    const channel = supabase
      .channel(`notif-feed-${uid}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, (payload) => {
        const f = filters.current;
        if (payload.eventType === "DELETE") {
          const oldId = (payload.old as { id?: string }).id;
          if (oldId) setItems((prev) => prev.filter((n) => n.id !== oldId));
        } else {
          const row = payload.new as Notif;
          const fits = matchesSection(row.type, f.section) && matchesSearch(row, f.search);
          setItems((prev) => {
            const index = prev.findIndex((n) => n.id === row.id);
            if (index >= 0) return prev.map((n) => (n.id === row.id ? { ...n, ...row } : n));
            if (payload.eventType !== "INSERT" || !fits || (f.unreadOnly && row.read_at)) return prev;
            return [row, ...prev];
          });
        }
        scheduleCounts();
      })
      .subscribe();
    return () => {
      if (countTimer.current) clearTimeout(countTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [uid, scheduleCounts]);

  const failed = useCallback((message: string) => {
    toast.error(message);
    void loadPage();
    void refreshCounts();
  }, [loadPage, refreshCounts]);

  const markRead = useCallback(async (n: Notif) => {
    if (!uid || n.read_at) return;
    const readAt = new Date().toISOString();
    setItems((prev) => prev.map((item) => (item.id === n.id ? { ...item, read_at: readAt } : item)));
    setCounts((c) => ({ ...c, unread: Math.max(0, c.unread - 1) }));
    const { error } = await supabase.from("notifications").update({ read_at: readAt }).eq("id", n.id).eq("user_id", uid);
    if (error) failed("Couldn't mark that as read.");
  }, [uid, failed]);

  const toggle = useCallback((n: Notif) => {
    setExpanded((prev) => ({ ...prev, [n.id]: !prev[n.id] }));
    void markRead(n);
  }, [markRead]);

  const open = useCallback(async (n: Notif) => {
    await markRead(n);
    if (n.link) nav({ to: n.link as any });
  }, [markRead, nav]);

  const remove = useCallback(async (n: Notif) => {
    if (!uid) return;
    setItems((prev) => prev.filter((item) => item.id !== n.id));
    setCounts((c) => ({ total: Math.max(0, c.total - 1), unread: Math.max(0, c.unread - (n.read_at ? 0 : 1)) }));
    const { error } = await supabase.from("notifications").delete().eq("id", n.id).eq("user_id", uid);
    if (error) failed("Couldn't delete that notification.");
    else toast.success("Notification deleted");
  }, [uid, failed]);

  const markAllRead = async () => {
    if (!uid) return;
    const readAt = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: readAt })));
    setCounts((c) => ({ ...c, unread: 0 }));
    const { error } = await supabase.from("notifications").update({ read_at: readAt }).eq("user_id", uid).is("read_at", null);
    if (error) failed("Couldn't mark everything as read.");
    else toast.success("All marked read");
  };

  const deleteAll = async () => {
    if (!uid) return;
    setConfirmDelete(false);
    const { error } = await supabase.from("notifications").delete().eq("user_id", uid);
    if (error) { failed("Couldn't delete your notifications."); return; }
    setItems([]);
    setHasMore(false);
    setCounts({ total: 0, unread: 0 });
    toast.success("All notifications deleted");
  };

  const loadMore = () => {
    const last = items[items.length - 1];
    if (!last || loadingMore) return;
    setLoadingMore(true);
    void loadPage(last.created_at);
  };

  // In the Unread tab, a notification being read stays put until it is closed.
  const visible = useMemo(
    () => (unreadOnly ? items.filter((n) => !n.read_at || expanded[n.id]) : items),
    [items, unreadOnly, expanded],
  );
  const groups = useMemo(() => groupNotifications(visible), [visible]);
  const lastGroup = [...GROUPS].reverse().find((g) => groups[g.id].length > 0)?.id;
  const allCollapsed = GROUPS.every((g) => collapsed[g.id]);
  const activeSection = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0]!;
  const showSearchRow = searchOpen || searchInput.length > 0;

  const searchField = (
    <label className="relative block w-full">
      <span className="sr-only">Search notifications</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--nc-muted)]" />
      <input
        type="search"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        placeholder="Search notifications"
        className="h-10 w-full rounded-full border border-[var(--nc-line)] bg-[var(--nc-surface)] pl-9 pr-9 text-base text-[var(--nc-text)] placeholder:text-[var(--nc-muted)] outline-none transition focus:border-[var(--nc-blue)] sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {searchInput && (
        <button type="button" aria-label="Clear search" onClick={() => setSearchInput("")} className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[var(--nc-muted)] hover:text-[var(--nc-text)]">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </label>
  );

  return (
    <div className="notif-center min-h-screen px-4 pb-12 pt-6 sm:px-6 sm:pt-8">
      <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-8">
        {/* Desktop rail */}
        <aside className="hidden lg:block">
          <nav aria-label="Notification sections" className="sticky top-24 rounded-2xl border border-[var(--nc-line)] bg-[var(--nc-surface)] p-3">
            <div className="flex items-center gap-2.5 px-2 pb-3 pt-1">
              <img src={tunevioLogo.url} alt="" className="h-8 w-8 object-contain" />
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">Tunevio</p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--nc-muted)]">Command Center</p>
              </div>
            </div>
            <div className="h-px bg-[var(--nc-line)]" />
            <ul className="mt-3 flex flex-col gap-1">
              {SECTIONS.map((s) => {
                const active = s.id === section;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-current={active ? "page" : undefined}
                      onClick={() => setSection(s.id)}
                      className={cn(
                        "relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition",
                        active
                          ? "bg-[color-mix(in_srgb,var(--nc-blue)_14%,transparent)] font-semibold text-[var(--nc-text)]"
                          : "text-[var(--nc-muted)] hover:bg-[var(--nc-raised)] hover:text-[var(--nc-text)]",
                      )}
                    >
                      {active && <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-[var(--nc-blue)]" />}
                      <s.icon className={cn("h-4 w-4 shrink-0", active && "text-[var(--nc-cyan)]")} />
                      <span className="min-w-0 flex-1 truncate">{s.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="my-3 h-px bg-[var(--nc-line)]" />
            <Link to="/settings/notifications" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--nc-muted)] transition hover:bg-[var(--nc-raised)] hover:text-[var(--nc-text)]">
              <Settings className="h-4 w-4 shrink-0" />
              Notification settings
            </Link>
          </nav>
        </aside>

        <main className="min-w-0">
          {/* Header */}
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Notifications</h1>
                {counts.unread > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color-mix(in_srgb,var(--nc-blue)_45%,transparent)] bg-[color-mix(in_srgb,var(--nc-blue)_14%,transparent)] px-2 py-0.5 text-[11px] font-semibold text-[var(--nc-cyan)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--nc-blue)]" />
                    {counts.unread > 999 ? "999+" : counts.unread} unread
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-[var(--nc-muted)]">Stay updated with everything happening on Tunevio.</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={markAllRead} disabled={counts.unread === 0} aria-label="Mark all as read" title="Mark all as read" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--nc-line)] bg-[var(--nc-surface)] text-[var(--nc-cyan)] transition hover:border-[var(--nc-blue)] disabled:cursor-not-allowed disabled:opacity-40">
                <CheckCheck className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setConfirmDelete(true)} disabled={counts.total === 0 && items.length === 0} aria-label="Delete all notifications" title="Delete all notifications" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--nc-line)] bg-[var(--nc-surface)] text-destructive transition hover:border-destructive disabled:cursor-not-allowed disabled:opacity-40">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Mobile sections */}
          <div className="-mx-4 mt-4 overflow-x-auto px-4 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div role="tablist" aria-label="Notification sections" className="flex w-max gap-2">
              {SECTIONS.map((s) => {
                const active = s.id === section;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSection(s.id)}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition",
                      active
                        ? "border-[var(--nc-blue)] bg-[color-mix(in_srgb,var(--nc-blue)_16%,transparent)] text-[var(--nc-text)]"
                        : "border-[var(--nc-line)] bg-[var(--nc-surface)] text-[var(--nc-muted)]",
                    )}
                  >
                    <s.icon className={cn("h-3.5 w-3.5", active && "text-[var(--nc-cyan)]")} />
                    {s.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filters */}
          <div className="mt-4 flex items-center gap-2 lg:mt-6">
            <div role="tablist" aria-label="Notification filter" className="inline-flex shrink-0 rounded-full border border-[var(--nc-line)] bg-[var(--nc-surface)] p-1">
              {([
                { only: false, label: "All", count: counts.total },
                { only: true, label: "Unread", count: counts.unread },
              ] as const).map((tab) => {
                const active = unreadOnly === tab.only;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setUnreadOnly(tab.only)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition",
                      active ? "bg-[var(--nc-blue)] text-white shadow-[0_0_16px_-6px_var(--nc-blue)]" : "text-[var(--nc-muted)] hover:text-[var(--nc-text)]",
                    )}
                    style={active ? { color: "#fff" } : undefined}
                  >
                    {tab.label}
                    <span className={cn("rounded-full px-1.5 text-[10px] tabular-nums", active ? "bg-black/25" : "bg-[var(--nc-raised)]")}>
                      {tab.count > 9999 ? "9999+" : tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="hidden min-w-0 flex-1 sm:block">{searchField}</div>
            <div className="flex-1 sm:hidden" />
            <button
              type="button"
              aria-label="Search notifications"
              aria-expanded={showSearchRow}
              onClick={() => setSearchOpen((v) => !v)}
              className={cn(
                "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-[var(--nc-surface)] transition sm:hidden",
                showSearchRow ? "border-[var(--nc-blue)] text-[var(--nc-cyan)]" : "border-[var(--nc-line)] text-[var(--nc-muted)]",
              )}
            >
              <Search className="h-4 w-4" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Filter settings" title="Filter settings" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--nc-line)] bg-[var(--nc-surface)] text-[var(--nc-muted)] transition hover:border-[var(--nc-blue)] hover:text-[var(--nc-text)]">
                  <SlidersHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>Filter settings</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => setUnreadOnly((v) => !v)}>
                  {unreadOnly ? "Show all notifications" : "Show unread only"}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setCollapsed({ today: !allCollapsed, yesterday: !allCollapsed, earlier: !allCollapsed })}>
                  {allCollapsed ? "Expand all groups" : "Collapse all groups"}
                </DropdownMenuItem>
                {(section !== "all" || unreadOnly || searchInput) && (
                  <DropdownMenuItem onSelect={() => { setSection("all"); setUnreadOnly(false); setSearchInput(""); setSearchOpen(false); }}>
                    Clear filters
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/settings/notifications">Notification settings</Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {showSearchRow && <div className="mt-2 sm:hidden">{searchField}</div>}

          {/* Feed */}
          <div className="mt-5" aria-live="polite" aria-busy={loading}>
            {loading ? (
              <ul className="overflow-hidden rounded-xl border border-[var(--nc-line)] bg-[var(--nc-surface)]" aria-label="Loading notifications">
                {[0, 1, 2, 3, 4].map((i) => (
                  <li key={i} className="flex items-center gap-3 border-b border-[var(--nc-line)] px-4 py-3.5 last:border-b-0">
                    <span className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-[var(--nc-raised)]" />
                    <span className="flex-1 space-y-2">
                      <span className="block h-3 w-2/5 animate-pulse rounded bg-[var(--nc-raised)]" />
                      <span className="block h-2.5 w-4/5 animate-pulse rounded bg-[var(--nc-raised)]" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : visible.length === 0 ? (
              <div className="rounded-xl border border-[var(--nc-line)] bg-[var(--nc-surface)] px-6 py-14 text-center">
                <span className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--nc-line)] bg-[var(--nc-raised)] text-[var(--nc-cyan)]">
                  {search ? <Search className="h-5 w-5" /> : <CheckCheck className="h-5 w-5" />}
                </span>
                <p className="text-sm font-semibold">
                  {search ? `No notifications match “${search}”.` : unreadOnly ? "No unread notifications." : section === "all" ? "You're all caught up." : `Nothing in ${activeSection.label} yet.`}
                </p>
                <p className="mt-1 text-xs text-[var(--nc-muted)]">New activity appears here the moment it happens.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-5">
                {GROUPS.map((group) => {
                  const rows = groups[group.id];
                  if (rows.length === 0) return null;
                  const isCollapsed = collapsed[group.id];
                  return (
                    <section key={group.id} aria-label={group.label}>
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        onClick={() => setCollapsed((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
                        className="flex min-h-9 w-full items-center gap-3 rounded-md text-left"
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--nc-muted)]">{group.label}</span>
                        <span className="rounded-full border border-[var(--nc-line)] bg-[var(--nc-surface)] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--nc-text)]">
                          {rows.length}{hasMore && group.id === lastGroup ? "+" : ""}
                        </span>
                        <span className="h-px flex-1 bg-[var(--nc-line)]" />
                        <ChevronDown className={cn("h-4 w-4 text-[var(--nc-muted)] transition-transform", isCollapsed && "-rotate-90")} />
                      </button>
                      {!isCollapsed && (
                        <ul className="mt-2 overflow-hidden rounded-xl border border-[var(--nc-line)] bg-[var(--nc-surface)]">
                          {rows.map((n) => (
                            <NotificationRow key={n.id} n={n} expanded={!!expanded[n.id]} onToggle={toggle} onOpen={open} onMarkRead={markRead} onDelete={remove} />
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
                {hasMore && (
                  <button type="button" onClick={loadMore} disabled={loadingMore} className="mx-auto inline-flex h-10 items-center rounded-full border border-[var(--nc-line)] bg-[var(--nc-surface)] px-5 text-xs font-semibold text-[var(--nc-cyan)] transition hover:border-[var(--nc-blue)] disabled:opacity-60">
                    {loadingMore ? "Loading…" : "Load older notifications"}
                  </button>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all notifications?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes every notification in your account, including ones not shown here. It can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteAll} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete all</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type RowProps = {
  n: Notif;
  expanded: boolean;
  onToggle: (n: Notif) => void;
  onOpen: (n: Notif) => void;
  onMarkRead: (n: Notif) => void;
  onDelete: (n: Notif) => void;
};

const NotificationRow = memo(function NotificationRow({ n, expanded, onToggle, onOpen, onMarkRead, onDelete }: RowProps) {
  const Icon = iconFor(n.type);
  const kind = notificationKind(n.type);
  const unread = !n.read_at;
  const long = !!n.body && (n.body.length > 90 || n.body.includes("\n"));
  const hasMedia = !!n.media_url && (n.media_type === "image" || n.media_type === "video");
  const stop = (e: React.MouseEvent, action: (n: Notif) => void) => { e.stopPropagation(); action(n); };
  const pill = "inline-flex h-8 items-center rounded-full border px-3 text-[11px] font-semibold transition";

  return (
    <li data-unread={unread} className="nc-row relative border-b border-[var(--nc-line)] last:border-b-0">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={() => onToggle(n)}
        onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onToggle(n); } }}
        className="flex cursor-pointer items-start gap-3 px-3.5 py-3 sm:px-4"
      >
        <span
          className={cn(
            "relative mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
            kind === "live"
              ? "border-[color-mix(in_srgb,var(--nc-live)_40%,transparent)] bg-[color-mix(in_srgb,var(--nc-live)_12%,transparent)] text-[var(--nc-live)]"
              : "border-[var(--nc-line)] bg-[var(--nc-raised)] text-[var(--nc-cyan)]",
            !unread && "opacity-70",
          )}
        >
          <Icon className="h-4 w-4" />
          {kind === "live" && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--nc-surface)] bg-[var(--nc-live)]" />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <p className={cn("min-w-0 flex-1 break-words text-sm leading-snug", unread ? "font-semibold text-[var(--nc-text)]" : "font-medium text-[var(--nc-muted)]")}>{n.title}</p>
            <time dateTime={n.created_at} title={new Date(n.created_at).toLocaleString()} className="shrink-0 pt-0.5 text-[11px] tabular-nums text-[var(--nc-muted)]">
              {formatNotificationTime(n.created_at)}
            </time>
          </div>
          {n.body && (
            <p className={cn("mt-0.5 break-words text-[13px] leading-snug text-[var(--nc-muted)]", expanded ? "whitespace-pre-line text-[var(--nc-text)]/85" : "line-clamp-2 sm:line-clamp-1")}>{n.body}</p>
          )}
          {expanded && hasMedia && n.media_type === "image" && (
            <img src={n.media_url!} alt={`Image attached to ${n.title}`} loading="lazy" className="mt-3 block h-auto w-full max-w-xl rounded-lg object-contain" />
          )}
          {expanded && hasMedia && n.media_type === "video" && (
            <video src={n.media_url!} controls playsInline preload="metadata" onClick={(e) => e.stopPropagation()} className="mt-3 max-h-80 w-full max-w-xl rounded-lg bg-black" />
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2 empty:hidden">
            {unread && <span className="rounded-full bg-[color-mix(in_srgb,var(--nc-blue)_18%,transparent)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--nc-cyan)]">New</span>}
            {!expanded && hasMedia && <span className="text-[11px] text-[var(--nc-muted)]">{n.media_type === "image" ? "Photo attached" : "Video attached"}</span>}
            {n.link && (
              <button type="button" onClick={(e) => stop(e, onOpen)} className={cn(pill, "border-[color-mix(in_srgb,var(--nc-blue)_50%,transparent)] bg-[color-mix(in_srgb,var(--nc-blue)_12%,transparent)] text-[var(--nc-cyan)] hover:bg-[color-mix(in_srgb,var(--nc-blue)_22%,transparent)]")}>
                Open page
              </button>
            )}
            {!n.link && !expanded && (long || hasMedia) && (
              <span className={cn(pill, "border-[var(--nc-line)] text-[var(--nc-cyan)]")}>Read more</span>
            )}
            {expanded && (
              <>
                {unread && (
                  <button type="button" onClick={(e) => stop(e, onMarkRead)} className={cn(pill, "border-[var(--nc-line)] text-[var(--nc-text)] hover:border-[var(--nc-blue)]")}>Mark read</button>
                )}
                <button type="button" onClick={(e) => stop(e, onDelete)} aria-label={`Delete notification: ${n.title}`} className={cn(pill, "gap-1.5 border-[var(--nc-line)] text-destructive hover:border-destructive")}>
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 self-center">
          {unread && <span aria-label="Unread" className="h-2 w-2 rounded-full bg-[var(--nc-blue)] shadow-[0_0_8px_var(--nc-blue)]" />}
          <ChevronRight className={cn("h-4 w-4 text-[var(--nc-muted)] transition-transform", expanded && "rotate-90")} />
        </div>
      </div>
    </li>
  );
});
