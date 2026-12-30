import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import {
  LayoutDashboard, Users, Radio, Star, PlayCircle, Calendar,
  BarChart3, Settings, Menu, Search, Bell, ChevronDown, ChevronRight,
  LogOut, User as UserIcon, Crown, Music2, Video, Mic2, Sparkles, ShieldCheck, List,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { SignedImg } from "@/components/ui/signed-img";

type Leaf = { to: string; label: string; search?: Record<string, string> };
type NavEntry =
  | { kind: "link"; to: string; label: string; icon: any }
  | { kind: "group"; key: string; label: string; icon: any; accent?: "broadcast" | "stage"; children: Leaf[] };

const NAV: NavEntry[] = [
  { kind: "link", to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { kind: "link", to: "/stream-studio", label: "Stream Studio", icon: PlayCircle },
  { kind: "link", to: "/labels", label: "Label Command Center", icon: Crown },
  {
    kind: "group", key: "artists", label: "Artists", icon: Star,
    children: [
      { to: "/admin/artists", label: "Artist Directory" },
      { to: "/admin/artists", label: "Verification", search: { tab: "verification" } },
      { to: "/admin/applications", label: "Account Applications" },
      { to: "/admin/users", label: "Account Management" },
      { to: "/admin/users", label: "Permissions", search: { tab: "permissions" } },
    ],
  },
  {
    kind: "group", key: "music", label: "Music Library", icon: Music2,
    children: [
      { to: "/admin/content", label: "All Music" },
      { to: "/admin/content", label: "Pending Releases", search: { tab: "pending" } },
      { to: "/admin/content", label: "Content Review", search: { tab: "review" } },
      { to: "/admin/content", label: "Distribution", search: { tab: "distribution" } },
    ],
  },
  {
    kind: "group", key: "video", label: "Video Center", icon: Video,
    children: [
      { to: "/admin/content", label: "Music Videos", search: { type: "video" } },
      { to: "/admin/content", label: "Video Approval", search: { type: "video", tab: "approval" } },
      { to: "/admin/content", label: "Content Moderation", search: { tab: "moderation" } },
    ],
  },
  {
    kind: "group", key: "broadcast", label: "Broadcast Mode", icon: Radio, accent: "broadcast",
    children: [
      { to: "/admin/streams", label: "Live Broadcast Control" },
      { to: "/admin/streams", label: "Featured Artist Streams", search: { tab: "featured" } },
      { to: "/admin/events", label: "Event Scheduling" },
      { to: "/admin/announcements", label: "Announcements" },
    ],
  },
  {
    kind: "group", key: "stage", label: "Stage Mode", icon: Mic2, accent: "stage",
    children: [
      { to: "/admin/streams", label: "Virtual Stage Management", search: { mode: "stage" } },
      { to: "/admin/streams", label: "Performance Queue", search: { mode: "stage", tab: "queue" } },
      { to: "/admin/events", label: "Event Production", search: { tab: "production" } },
      { to: "/admin/streams", label: "Audience Control", search: { mode: "stage", tab: "audience" } },
    ],
  },
  { kind: "link", to: "/admin/settings", label: "Platform Settings", icon: Settings },
  { kind: "link", to: "/admin/users", label: "User Management", icon: Users },
  { kind: "link", to: "/admin/analytics", label: "Revenue & Reporting", icon: BarChart3 },
  { kind: "link", to: "/admin/ads", label: "Ads Dashboard", icon: BarChart3 },
  { kind: "link", to: "/admin/host-tiers", label: "Host Tiers", icon: BarChart3 },
  { kind: "link", to: "/admin/artist-referrals", label: "Artist Referrals", icon: BarChart3 },
  { kind: "link", to: "/admin/rights", label: "Music Rights", icon: ShieldCheck },
  { kind: "link", to: "/admin/certifications", label: "Certifications", icon: Crown },
  { kind: "link", to: "/admin/founding-100", label: "Founding 100", icon: Crown },
  { kind: "link", to: "/admin/nfc-orders", label: "NFC Tag Orders", icon: BarChart3 },
  { kind: "link", to: "/admin/merchandise", label: "Merchandise", icon: BarChart3 },
  { kind: "link", to: "/admin/assistant", label: "AI Assistant", icon: BarChart3 },
  { kind: "link", to: "/admin/navigation", label: "Navigation Bar", icon: List },
  {
    kind: "group", key: "trust", label: "Trust & Safety", icon: ShieldCheck,
    children: [
      { to: "/admin/reports", label: "Content Reports" },
      { to: "/admin/vote-attempts", label: "Battle Vote Attempts" },
      { to: "/admin/ops", label: "Live Ops Feed" },
      { to: "/admin/audit", label: "Audit Log" },
      { to: "/admin/legal", label: "Legal Documents" },
    ],
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    artists: true, music: false, video: false, broadcast: true, stage: true,
  });
  const [navEl, setNavEl] = useState<HTMLElement | null>(null);
  const navDrag = useRef<{ y: number; top: number } | null>(null);
  const [navBox, setNavBox] = useState({ top: 0, full: 0, view: 0 });

  // The menu list scrolls inside the sidebar so its items always stay clear of
  // the footer. The bar below is drawn rather than native, because mobile and
  // headless browsers hide native scrollbars until the user is mid-swipe.
  useEffect(() => {
    if (!navEl) return;
    const sync = () => setNavBox({ top: navEl.scrollTop, full: navEl.scrollHeight, view: navEl.clientHeight });
    sync();
    navEl.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(navEl);
    return () => {
      navEl.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [navEl]);


  const navScrolls = navBox.full > navBox.view + 4;
  const navMax = Math.max(1, navBox.full - navBox.view);
  const navThumbHeight = navScrolls
    ? Math.max(40, Math.round((navBox.view * navBox.view) / navBox.full))
    : 0;
  const navThumbTop = Math.round((navBox.top / navMax) * Math.max(0, navBox.view - navThumbHeight));
  const navPercent = Math.round((navBox.top / navMax) * 100);

  const onNavThumbDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = navEl;

    if (!el) return;
    navDrag.current = { y: event.clientY, top: el.scrollTop };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onNavThumbMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = navEl;

    const drag = navDrag.current;
    if (!el || !drag) return;
    const travel = Math.max(1, el.clientHeight - navThumbHeight);
    el.scrollTop = drag.top + ((event.clientY - drag.y) * (el.scrollHeight - el.clientHeight)) / travel;
  };

  const onNavThumbUp = () => {
    navDrag.current = null;
  };

  const isAdmin = auth.roles.includes("admin");


  useEffect(() => { setMobileOpen(false); setProfileMenu(false); }, [pathname]);

  useEffect(() => {
    if (!auth.loading && !auth.rolesLoading && !isAdmin) navigate({ to: "/access-denied" });
  }, [auth.loading, auth.rolesLoading, isAdmin, navigate]);

  if (auth.loading || auth.rolesLoading) {
    return <div className="grid min-h-screen place-items-center bg-[#050509] text-white/60 text-sm">Loading admin…</div>;
  }
  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-[#050509] text-white flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 transform flex-col border-r border-white/10 bg-[#0a0a14] transition-transform lg:sticky lg:inset-y-auto lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-white/10 px-5">

          <div className="text-xl font-black tracking-tight">
            <span className="text-white">Tunevio</span>

          </div>
        </div>
        <div className="shrink-0 px-4 pt-5 pb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-blue-400">
          Admin Panel
        </div>
        <div className="relative flex min-h-0 flex-1">
        <nav
          id="admin-nav"
          ref={setNavEl}
          className="tv-scroll min-h-0 w-full flex-1 overflow-y-auto overscroll-contain px-2 pb-4"
        >



          {NAV.map((entry) => {
            if (entry.kind === "link") {
              const active = pathname === entry.to || (entry.to !== "/admin" && pathname.startsWith(entry.to + "/"));
              const Icon = entry.icon;
              return (
                <Link
                  key={entry.to + entry.label}
                  to={entry.to}
                  className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                    active
                      ? "bg-gradient-to-r from-blue-600/90 to-blue-500/70 text-white shadow-[0_4px_20px_-4px_rgba(59,130,246,0.5)]"
                      : "text-white/65 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {entry.label}
                </Link>
              );
            }
            const Icon = entry.icon;
            const open = openGroups[entry.key];
            const groupActive = entry.children.some((c) => pathname === c.to || pathname.startsWith(c.to + "/"));
            const accentLabel =
              entry.accent === "broadcast"
                ? "from-fuchsia-600/20 to-pink-500/10 border-fuchsia-500/30 text-fuchsia-300"
                : entry.accent === "stage"
                ? "from-cyan-500/20 to-blue-600/10 border-cyan-400/30 text-cyan-300"
                : "";
            return (
              <div key={entry.key} className="mb-1">
                <button
                  type="button"
                  onClick={() => setOpenGroups((p) => ({ ...p, [entry.key]: !p[entry.key] }))}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition ${
                    entry.accent
                      ? `border bg-gradient-to-r ${accentLabel}`
                      : groupActive
                      ? "bg-white/5 text-white"
                      : "text-white/65 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {entry.accent ? <Sparkles className="h-3.5 w-3.5" /> : <Icon className="h-4 w-4" />}
                    <span className={entry.accent ? "font-bold uppercase tracking-[0.18em] text-[11px]" : ""}>
                      {entry.label}
                    </span>
                  </span>
                  <ChevronRight className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`} />
                </button>
                {open && (
                  <div className="mt-1 ml-3 border-l border-white/10 pl-3">
                    {entry.children.map((c) => {
                      const active =
                        pathname === c.to &&
                        // disambiguate same-route children by label so only one highlights
                        (!c.search || true);
                      return (
                        <Link
                          key={entry.key + c.label}
                          to={c.to}
                          search={c.search as any}
                          className={`mb-0.5 flex items-center gap-2 rounded-md px-3 py-1.5 text-[13px] transition ${
                            active
                              ? "text-white"
                              : "text-white/55 hover:bg-white/5 hover:text-white"
                          }`}
                        >
                          <span className="h-1 w-1 rounded-full bg-current opacity-50" />
                          {c.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
          {navScrolls && (
            <div className="pointer-events-none absolute inset-y-0 right-[3px] w-[6px]">
              <div className="absolute inset-0 rounded-full bg-white/5" />
              <div
                role="scrollbar"
                aria-controls="admin-nav"
                aria-orientation="vertical"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={navPercent}
                onPointerDown={onNavThumbDown}
                onPointerMove={onNavThumbMove}
                onPointerUp={onNavThumbUp}
                onPointerCancel={onNavThumbUp}
                className="pointer-events-auto absolute left-0 w-full cursor-grab touch-none rounded-full bg-gradient-to-b from-brand-cyan to-brand-blue active:cursor-grabbing"
                style={{ height: navThumbHeight, top: navThumbTop }}
              />
            </div>
          )}
        </div>

        <div className="mx-3 mt-2 mb-3 shrink-0 rounded-xl border border-blue-500/30 bg-gradient-to-br from-blue-600/15 to-violet-600/10 p-4">

          <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-blue-300">
            <Crown className="h-3 w-3" /> Tunevio PRO ADMIN
          </div>
          <div className="mt-1 text-xs text-white/70">Manage your network like a pro.</div>
          <Link to="/admin/settings" className="mt-3 inline-flex w-full items-center justify-center rounded-md bg-blue-600 px-3 py-2 text-xs font-bold hover:bg-blue-500">
            Manage Plan
          </Link>
        </div>

        <div className="shrink-0 border-t border-white/10 p-3">
          <Link to="/admin/profile" className="flex items-center gap-3 rounded-lg p-2 hover:bg-white/5">
            <Avatar url={auth.avatarUrl} name={auth.displayName} />
            <div className="flex-1 min-w-0">
              <div className="truncate text-sm font-semibold">{auth.displayName || "Admin"}</div>
              <div className="text-[10px] uppercase tracking-wider text-white/40">Super Admin</div>
            </div>
          </Link>
        </div>
      </aside>

      {mobileOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/10 bg-[#050509]/85 px-4 backdrop-blur sm:px-6">
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 hover:bg-white/5 lg:hidden"
            aria-label="Toggle sidebar"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="relative flex-1 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
            <input
              placeholder="Search for users, shows, content…"
              className="w-full rounded-full border border-white/10 bg-white/5 py-2 pl-10 pr-4 text-sm outline-none placeholder:text-white/30 focus:border-blue-500/50"
            />
          </div>
          <button className="relative grid h-9 w-9 place-items-center rounded-full border border-white/10 hover:bg-white/5">
            <Bell className="h-4 w-4" />
          </button>
          <Link to="/admin/settings" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 hover:bg-white/5">
            <Settings className="h-4 w-4" />
          </Link>
          <div className="relative">
            <button
              onClick={() => setProfileMenu((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-white/10 py-1 pl-1 pr-3 hover:bg-white/5"
            >
              <Avatar url={auth.avatarUrl} name={auth.displayName} size={28} />
              <div className="hidden text-left sm:block">
                <div className="text-xs font-semibold leading-tight">{auth.displayName || "Admin"}</div>
                <div className="text-[10px] text-white/40">Super Admin</div>
              </div>
              <ChevronDown className="h-3 w-3 text-white/60" />
            </button>
            {profileMenu && (
              <div className="absolute right-0 top-12 w-52 overflow-hidden rounded-xl border border-white/10 bg-[#0a0a14] shadow-2xl">
                <Link to="/admin/profile" className="flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-white/5">
                  <UserIcon className="h-4 w-4" /> Admin Profile
                </Link>
                <Link to="/admin/settings" className="flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-white/5">
                  <Settings className="h-4 w-4" /> System Settings
                </Link>
                <button
                  onClick={async () => { try { await auth.signOut(); } finally { navigate({ to: "/admin/login", replace: true }); } }}
                  className="flex w-full items-center gap-2 border-t border-white/5 px-3 py-2.5 text-sm text-red-300 hover:bg-red-500/10"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="min-h-[calc(100vh-4rem)] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

function Avatar({ url, name, size = 36 }: { url: string | null; name: string; size?: number }) {
  const initials = (name || "A").split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return url ? (
    <SignedImg src={url} alt="" style={{ width: size, height: size }} className="rounded-full object-cover" />
  ) : (
    <div
      style={{ width: size, height: size }}
      className="grid place-items-center rounded-full bg-gradient-to-br from-blue-500 to-violet-500 text-xs font-bold"
    >
      {initials}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-white/60">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-white/10 bg-[#0d0d18] p-5 ${className}`}>{children}</div>
  );
}

export function EmptyState({ icon: Icon, title, hint }: { icon: any; title: string; hint?: string }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] py-16 text-center">
      <Icon className="mb-3 h-8 w-8 text-white/30" />
      <div className="text-sm font-semibold text-white/80">{title}</div>
      {hint && <div className="mt-1 max-w-sm text-xs text-white/40">{hint}</div>}
    </div>
  );
}