import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  BarChart3, Bell, CircleDollarSign, Disc3, ExternalLink, FileText, Globe2,
  Inbox, LayoutDashboard, Menu, Plus, Settings, ShieldCheck, Sparkles, UserCog, Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { createLabelInvite, listMyLabels } from "@/lib/labels.functions";
import type { LabelContext } from "@/lib/label-command.functions";
import { formatUnread, useUnreadCount } from "@/components/UnreadBadge";
import {
  Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger,
} from "@/components/ui/sheet";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import logo from "@/assets/tunevio-icon.png.asset.json";

export const LABEL_SECTIONS = [
  "overview", "artists", "releases", "royalties", "analytics", "contracts",
  "distributions", "profile", "team", "inbox", "settings",
] as const;
export type LabelSection = (typeof LABEL_SECTIONS)[number];

type NavItem = {
  id: LabelSection;
  label: string;
  icon: typeof LayoutDashboard;
  show: (c: LabelContext) => boolean;
};

export const LABEL_NAV: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, show: () => true },
  { id: "artists", label: "Artists", icon: Users, show: (c) => c.can.manageRoster },
  { id: "releases", label: "Releases", icon: Disc3, show: (c) => c.can.viewReleases },
  { id: "royalties", label: "Royalties & Earnings", icon: CircleDollarSign, show: (c) => c.can.viewEarnings },
  { id: "analytics", label: "Analytics", icon: BarChart3, show: (c) => c.can.viewReleases || c.can.viewEarnings },
  { id: "contracts", label: "Contracts", icon: FileText, show: (c) => c.can.manageRoster },
  { id: "distributions", label: "Distributions", icon: Globe2, show: (c) => c.can.viewReleases },
  { id: "profile", label: "Label Profile", icon: ShieldCheck, show: (c) => c.can.editLabel },
  { id: "team", label: "Team Members", icon: UserCog, show: (c) => c.can.manageTeam },
  { id: "inbox", label: "Inbox", icon: Inbox, show: () => true },
  { id: "settings", label: "Settings", icon: Settings, show: (c) => c.can.editLabel },
];

export function visibleLabelNav(context: LabelContext) {
  return LABEL_NAV.filter((item) => item.show(context));
}

// ---------------------------------------------------------------------------
// Shared presentation primitives
// ---------------------------------------------------------------------------

export function money(cents: number) {
  return `$${(Number(cents) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function compactNum(value: number) {
  const n = Number(value) || 0;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`;
  return n.toLocaleString();
}

export function LabelCard({
  title, action, children, className, bodyClassName,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5", className)}>
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="text-sm font-bold tracking-wide text-bone">{title}</h2> : <span />}
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function Trend({ pct, suffix = "vs last month" }: { pct: number | null; suffix?: string }) {
  if (pct === null || !Number.isFinite(pct)) {
    return <p className="text-[11px] text-bone/40">{suffix}</p>;
  }
  const up = pct >= 0;
  return (
    <p className={cn("text-[11px] font-semibold", up ? "text-success" : "text-red-400")}>
      <span aria-hidden>{up ? "▲" : "▼"}</span> {Math.abs(pct).toFixed(1)}% {suffix}
    </p>
  );
}

export function LabelStat({
  label, value, icon: Icon, hint, trend,
}: {
  label: string;
  value: string;
  icon: typeof LayoutDashboard;
  hint?: string;
  trend?: number | null;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-blue/20 text-brand-cyan">
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-[10px] uppercase tracking-[0.14em] text-bone/40">{label}</span>
      </div>
      <p className="mt-3 text-2xl font-black text-bone">{value}</p>
      {trend !== undefined ? <Trend pct={trend} /> : null}
      {hint ? <p className="text-[11px] text-bone/40">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-6 text-center text-sm text-bone/45">
      {text}
    </p>
  );
}

export function LabelAvatar({
  src, name, size = 36, className,
}: { src?: string | null; name?: string | null; size?: number; className?: string }) {
  const initials = (name ?? "").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-[11px] font-bold text-brand-silver", className)}
      style={{ width: size, height: size }}
    >
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        initials || "•"
      )}
    </span>
  );
}

export function SectionHeader({
  title, subtitle, action,
}: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-black text-bone sm:text-2xl">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-bone/45">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function RangePicker({
  days, onChange, options = [7, 30, 90, 365],
}: { days: number; onChange: (days: number) => void; options?: number[] }) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-full border border-white/10 bg-black/30 p-1">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          className={cn(
            "rounded-full px-3 py-1.5 text-xs font-semibold transition",
            days === option ? "bg-brand-blue text-bone" : "text-bone/50 hover:text-bone",
          )}
        >
          {option === 365 ? "Year" : option === 90 ? "Quarter" : option === 30 ? "Month" : "Week"}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

function NavLink({
  item, context, active, unread, onNavigate,
}: {
  item: NavItem;
  context: LabelContext;
  active: boolean;
  unread: number;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      to="/labels/$labelId"
      params={{ labelId: context.label.id }}
      search={{ section: item.id, days: 30 }}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
        active
          ? "border-brand-blue/70 bg-brand-blue/20 text-bone shadow-[0_0_22px_-8px_rgba(0,0,255,0.9)]"
          : "border-transparent text-bone/55 hover:bg-white/5 hover:text-bone",
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", active ? "text-brand-cyan" : "text-bone/40 group-hover:text-bone/70")} />
      <span className="flex-1 truncate">{item.label}</span>
      {item.id === "inbox" && unread > 0 ? (
        <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-brand-blue px-1.5 text-[10px] font-bold text-bone">
          {formatUnread(unread)}
        </span>
      ) : null}
    </Link>
  );
}

function PlanCard({ context }: { context: LabelContext }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-[0.14em] text-bone/45">Label Plan</span>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-blue/25 text-brand-cyan">
          <Sparkles className="h-3.5 w-3.5" />
        </span>
      </div>
      <p className="mt-2 text-sm font-black text-brand-cyan">{context.plan?.name ?? "Label Plan"}</p>
      <p className="mt-0.5 text-[11px] text-bone/40">
        {context.plan?.renewsAt
          ? `Renews ${new Date(context.plan.renewsAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
          : "Manage billing to see your renewal date"}
      </p>
      <Link
        to="/settings/billing"
        className="mt-3 block rounded-xl border border-white/15 px-3 py-2 text-center text-xs font-semibold text-bone/80 transition hover:border-brand-cyan/50 hover:text-bone"
      >
        Manage Plan
      </Link>
    </div>
  );
}

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <img src={logo.url} alt="Tunevio" className="h-9 w-9 object-contain" />
      <div className="min-w-0">
        <p className="truncate text-sm font-black tracking-[0.18em] text-brand-silver">TUNEVIO</p>
        <p className="truncate text-[10px] uppercase tracking-[0.18em] text-brand-cyan/80">Record Label Admin</p>
      </div>
    </div>
  );
}

export function LabelCommandShell({
  context, section, children, onInviteArtist,
}: {
  context: LabelContext;
  section: LabelSection;
  children: ReactNode;
  onInviteArtist: () => void;
}) {
  const auth = useAuth();
  const unread = useUnreadCount("notifications");
  const nav = visibleLabelNav(context);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const runMyLabels = useServerFn(listMyLabels);
  const labelsQuery = useQuery({
    queryKey: ["my-labels"],
    queryFn: () => runMyLabels(),
    enabled: !!auth.user,
    retry: false,
  });
  const otherLabels = (labelsQuery.data ?? []).filter((l) => l.label_id !== context.label.id);

  const sidebar = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col gap-5">
      <BrandMark />
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Label sections">
        {nav.map((item) => (
          <NavLink
            key={item.id}
            item={item}
            context={context}
            active={item.id === section}
            unread={unread}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      <PlanCard context={context} />
      <p className="text-[10px] uppercase tracking-[0.16em] text-bone/25">Powering Independent Music</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050509] text-bone">
      <div className="mx-auto flex w-full max-w-[1560px]">
        <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 flex-col border-r border-white/10 px-4 py-6 lg:flex">
          {sidebar()}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050509]/92 px-4 py-4 backdrop-blur sm:px-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
                  <SheetTrigger asChild>
                    <button
                      type="button"
                      aria-label="Open label menu"
                      className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 lg:hidden"
                    >
                      <Menu className="h-4 w-4 text-bone/80" />
                    </button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-[280px] border-white/10 bg-[#07070d] p-4">
                    <SheetHeader className="p-0">
                      <SheetTitle className="sr-only">Label navigation</SheetTitle>
                      <SheetDescription className="sr-only">Sections of the label command center</SheetDescription>
                    </SheetHeader>
                    <div className="mt-4 h-[calc(100%-1rem)]">
                      {sidebar(() => setDrawerOpen(false))}
                    </div>
                  </SheetContent>
                </Sheet>

                <div className="min-w-0">
                  <p className="text-[11px] text-bone/40">Welcome back,</p>
                  <h1 className="flex items-center gap-2 truncate text-lg font-black text-bone sm:text-xl">
                    <span className="truncate">{context.label.name}</span>
                    {context.ownerVerified ? (
                      <span title="Verified label" className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-blue p-0.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-bone" />
                      </span>
                    ) : null}
                  </h1>
                  <p className="text-[11px] text-bone/40">Label Command Center</p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {otherLabels.length > 0 ? (
                  <Sheet>
                    <SheetTrigger asChild>
                      <button
                        type="button"
                        className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-bone/75 transition hover:text-bone sm:inline-flex"
                      >
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-blue/25 text-[10px] font-black text-brand-cyan">
                          {context.label.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="max-w-[140px] truncate">{context.label.name}</span>
                      </button>
                    </SheetTrigger>
                    <SheetContent side="right" className="w-[280px] border-white/10 bg-[#07070d] p-4">
                      <SheetHeader className="p-0">
                        <SheetTitle className="text-sm text-bone">Switch label</SheetTitle>
                        <SheetDescription className="sr-only">Labels you belong to</SheetDescription>
                      </SheetHeader>
                      <div className="mt-4 flex flex-col gap-1">
                        {(labelsQuery.data ?? []).map((l) => (
                          <Link
                            key={l.label_id}
                            to="/labels/$labelId"
                            params={{ labelId: l.label_id }}
                            search={{ section: "overview", days: 30 }}
                            className={cn(
                              "rounded-xl border px-3 py-2.5 text-sm font-semibold transition",
                              l.label_id === context.label.id
                                ? "border-brand-blue/70 bg-brand-blue/20 text-bone"
                                : "border-transparent text-bone/60 hover:bg-white/5 hover:text-bone",
                            )}
                          >
                            <span className="block truncate">{l.name}</span>
                            <span className="text-[11px] capitalize text-bone/40">{l.role}</span>
                          </Link>
                        ))}
                      </div>
                    </SheetContent>
                  </Sheet>
                ) : null}

                <Link
                  to="/notifications"
                  aria-label="Notifications"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 transition hover:bg-white/10"
                >
                  <Bell className="h-4 w-4 text-bone/80" />
                  {unread > 0 ? (
                    <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-blue px-1 text-[9px] font-bold text-bone">
                      {formatUnread(unread)}
                    </span>
                  ) : null}
                </Link>

                <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-3 sm:flex">
                  <LabelAvatar size={26} name={auth.user?.email ?? "Label"} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-bone">{auth.user?.email?.split("@")[0] ?? "Label team"}</p>
                    <p className="truncate text-[10px] capitalize text-bone/40">{context.role ?? "Roster artist"}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                to="/labels/$labelId/showcases"
                params={{ labelId: context.label.id }}
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-bone/75 transition hover:border-brand-cyan/40 hover:text-bone"
              >
                <ExternalLink className="h-3.5 w-3.5" /> View Public Label Page
              </Link>
              {context.can.manageRoster ? (
                <button
                  type="button"
                  onClick={onInviteArtist}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-3 py-2 text-xs font-bold text-bone transition hover:brightness-125"
                >
                  <Plus className="h-3.5 w-3.5" /> Invite Artist
                </button>
              ) : null}
              <span className="ml-auto text-[11px] text-bone/35">
                {context.memberCount} seat{context.memberCount === 1 ? "" : "s"}
                {context.pendingInvites > 0 ? ` · ${context.pendingInvites} pending invite${context.pendingInvites === 1 ? "" : "s"}` : ""}
              </span>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6">{children}</main>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-4 text-[11px] text-bone/35 sm:px-6">
            <span>© {new Date().getFullYear()} Tunevio. All Rights Reserved.</span>
            <span>Powering Independent Music.</span>
          </footer>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Invite artist dialog (shared by the header and the quick actions)
// ---------------------------------------------------------------------------

export function InviteArtistDialog({
  open, onOpenChange, labelId, onInvited,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labelId: string;
  onInvited?: () => void;
}) {
  const runInvite = useServerFn(createLabelInvite);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState<string | null>(null);

  const invite = useMutation({
    mutationFn: () => runInvite({ data: { label_id: labelId, kind: "artist" } }),
    onSuccess: (res) => {
      setCode(res.code);
      toast.success("Artist invite link created");
      onInvited?.();
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not create invite"),
  });

  const url = code && typeof window !== "undefined" ? `${window.location.origin}/label-invite/${code}` : "";

  return (
    <Dialog open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) setCode(null); }}>
      <DialogContent className="border-white/10 bg-[#0a0a12] text-bone">
        <DialogHeader>
          <DialogTitle>Invite an artist to your roster</DialogTitle>
          <DialogDescription className="text-bone/50">
            Share the link below. When the artist accepts, they join your roster and their releases and
            earnings appear here.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Artist email (optional)"
            className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm outline-none focus:border-brand-cyan"
          />
          <button
            type="button"
            onClick={() => invite.mutate()}
            disabled={invite.isPending}
            className="w-full rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-bold text-bone transition hover:brightness-125 disabled:opacity-50"
          >
            {invite.isPending ? "Creating…" : "Create invite link"}
          </button>
          {code ? (
            <div className="rounded-xl border border-white/10 bg-black/40 p-3">
              <p className="break-all text-xs text-brand-cyan">{url}</p>
              <button
                type="button"
                onClick={() => { navigator.clipboard?.writeText(url); toast.success("Invite link copied"); }}
                className="mt-2 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-bone/80 hover:text-bone"
              >
                Copy link
              </button>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border border-white/12 px-4 py-2 text-sm font-semibold text-bone/70 hover:text-bone"
          >
            Done
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
