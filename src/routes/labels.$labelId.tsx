import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getLabelContext, type LabelContext } from "@/lib/label-command.functions";
import {
  InviteArtistDialog, LABEL_SECTIONS, LabelCommandShell, visibleLabelNav, type LabelSection,
} from "@/components/label/command-shell";
import { LabelOverview } from "@/components/label/LabelOverview";
import { LabelArtists } from "@/components/label/LabelArtists";
import { LabelReleases } from "@/components/label/LabelReleases";
import { LabelRoyalties } from "@/components/label/LabelRoyalties";
import { LabelAnalytics } from "@/components/label/LabelAnalytics";
import { LabelContracts } from "@/components/label/LabelContracts";
import { LabelDistributions } from "@/components/label/LabelDistributions";
import { LabelProfile } from "@/components/label/LabelProfile";
import { LabelTeam } from "@/components/label/LabelTeam";
import { LabelInbox } from "@/components/label/LabelInbox";
import { LabelSettings } from "@/components/label/LabelSettings";

/**
 * Search params stay optional so every existing link to a label keeps working;
 * the component supplies the defaults.
 */
function parseLabelSearch(search: Record<string, unknown>): { section?: LabelSection; days?: number } {
  const section = (LABEL_SECTIONS as readonly string[]).includes(String(search?.section))
    ? (search.section as LabelSection)
    : undefined;
  const raw = Number(search?.days);
  const days = Number.isFinite(raw) && raw >= 7 && raw <= 365 ? Math.round(raw) : undefined;
  return { section, days };
}

export const Route = createFileRoute("/labels/$labelId")({
  head: () => ({
    meta: [
      { title: "Label command center — Tunevio" },
      { name: "description", content: "Run your label from one place: roster, releases, royalties, analytics, contracts and distributions on Tunevio." },
      { property: "og:title", content: "Label command center — Tunevio" },
      { property: "og:description", content: "Run your label from one place: roster, releases, royalties, analytics, contracts and distributions on Tunevio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: parseLabelSearch,
  component: LabelRoute,
});

function LabelRoute() {
  const nested = useRouterState({ select: (state) => state.location.pathname.endsWith("/showcases") });
  return nested ? <Outlet /> : <LabelCommandCenter />;
}

function LabelCommandCenter() {
  const { labelId } = Route.useParams();
  const { section = "overview", days = 30 } = Route.useSearch();
  const auth = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const runContext = useServerFn(getLabelContext);
  const [inviteOpen, setInviteOpen] = useState(false);

  const q = useQuery({
    queryKey: ["label-context", labelId],
    queryFn: () => runContext({ data: { labelId } }),
    enabled: !!auth.user,
    retry: false,
  });

  if (!auth.user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050509] px-6">
        <Link to="/login" className="rounded-full bg-brand-cyan px-5 py-2.5 font-semibold text-black">Sign in</Link>
      </div>
    );
  }

  if (q.isError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#050509] px-6 text-center">
        <p className="text-sm text-bone/60">{(q.error as any)?.message ?? "Label unavailable"}</p>
        <Link to="/labels" className="text-sm text-brand-cyan hover:underline">Back to labels</Link>
      </div>
    );
  }

  if (!q.data) {
    return <div className="min-h-screen bg-[#050509] p-10 text-sm text-bone/50">Loading label…</div>;
  }

  const context = q.data as LabelContext;
  const allowed = visibleLabelNav(context).map((n) => n.id);
  const active: LabelSection = allowed.includes(section) ? section : "overview";
  const setDays = (next: number) =>
    navigate({ to: "/labels/$labelId", params: { labelId }, search: { section: active, days: next } });

  return (
    <>
      <LabelCommandShell context={context} section={active} onInviteArtist={() => setInviteOpen(true)}>
        <div className="mb-4">
          <Link to="/labels" className="inline-flex items-center gap-2 text-xs text-bone/45 hover:text-bone">
            <ArrowLeft className="h-3.5 w-3.5" /> All labels
          </Link>
        </div>

        {active === "overview" ? (
          <LabelOverview context={context} days={days} onDaysChange={setDays} onInviteArtist={() => setInviteOpen(true)} />
        ) : null}
        {active === "artists" ? (
          <LabelArtists context={context} days={days} onDaysChange={setDays} onInviteArtist={() => setInviteOpen(true)} />
        ) : null}
        {active === "releases" ? (
          <LabelReleases context={context} days={days} onDaysChange={setDays} />
        ) : null}
        {active === "royalties" ? <LabelRoyalties context={context} /> : null}
        {active === "analytics" ? <LabelAnalytics context={context} days={days} onDaysChange={setDays} /> : null}
        {active === "contracts" ? <LabelContracts context={context} /> : null}
        {active === "distributions" ? <LabelDistributions context={context} days={days} onDaysChange={setDays} /> : null}
        {active === "profile" ? <LabelProfile context={context} /> : null}
        {active === "team" ? <LabelTeam context={context} /> : null}
        {active === "inbox" ? <LabelInbox context={context} /> : null}
        {active === "settings" ? <LabelSettings context={context} /> : null}
      </LabelCommandShell>

      <InviteArtistDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        labelId={labelId}
        onInvited={() => {
          qc.invalidateQueries({ queryKey: ["label-context", labelId] });
          qc.invalidateQueries({ queryKey: ["label", labelId] });
          qc.invalidateQueries({ queryKey: ["label-overview", labelId] });
        }}
      />
    </>
  );
}
