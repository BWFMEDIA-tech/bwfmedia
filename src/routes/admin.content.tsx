import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { PlayCircle, Video, Mic, Disc3, Film } from "lucide-react";
import { SectionPage } from "@/components/admin/SectionPage";
import { DistributionReviewQueue } from "@/components/admin/DistributionReviewQueue";
import { VideoModerationQueue } from "@/components/admin/VideoModerationQueue";
import { getSectionStats } from "@/lib/admin-sections.functions";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/admin/content")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: typeof search.tab === "string" ? search.tab : undefined,
    type: typeof search.type === "string" ? search.type : undefined,
  }),
  head: () => ({ meta: [{ title: "Content — Admin" }, { name: "robots", content: "noindex" },
{ name: "description", content: "Tunevio admin content. Authorized administration and account management." },
{ property: "og:title", content: "Content — Admin" },
{ property: "og:description", content: "Tunevio admin content. Authorized administration and account management." },
{ property: "og:type", content: "website" },
{ name: "twitter:card", content: "summary_large_image" }] }),
  component: ContentAdmin,
});

function ContentAdmin() {
  const auth = useAuth();
  const { tab } = Route.useSearch();
  const fetchStats = useServerFn(getSectionStats);
  const stats = useQuery({ queryKey: ["admin-sections"], queryFn: () => fetchStats(), enabled: auth.roles.includes("admin") });

  if (tab === "distribution") {
    return (
      <SectionPage
        title="Distribution"
        subtitle="Review artist release submissions — approve, reject with notes, or mark live."
      >
        <DistributionReviewQueue />
      </SectionPage>
    );
  }

  if (tab === "videos") {
    return (
      <SectionPage
        title="Video Moderation"
        subtitle="Review music video submissions. Only approved videos appear on Tunevio."
      >
        <VideoModerationQueue />
      </SectionPage>
    );
  }

  return (
    <SectionPage
      title="Content"
      subtitle="Videos, recordings, and uploaded media across the network."
      stats={[
        { label: "Videos", value: stats.data?.videosCount ?? 0, icon: Video, color: "#0000FF" },
        { label: "Stream Recordings", value: stats.data?.recordingsCount ?? 0, icon: Mic, color: "#ef4444" },
        { label: "All Content", value: (stats.data?.videosCount ?? 0) + (stats.data?.recordingsCount ?? 0), icon: PlayCircle, color: "#00E6FF" },
      ]}
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/admin/content" search={{ tab: "videos", type: undefined }} className="rounded-2xl border border-white/10 bg-[#0d0d18] p-6 transition hover:border-amber-500/40">
          <Film className="h-6 w-6 text-amber-400" />
          <div className="mt-3 font-bold">Video Moderation</div>
          <div className="text-xs text-white/50">Approve, reject or request changes on submitted videos.</div>
        </Link>
        <Link to="/videos" className="rounded-2xl border border-white/10 bg-[#0d0d18] p-6 transition hover:border-blue-500/40">
          <Video className="h-6 w-6 text-blue-400" />
          <div className="mt-3 font-bold">Videos Library</div>
          <div className="text-xs text-white/50">Browse published videos.</div>
        </Link>
        <Link to="/recordings" className="rounded-2xl border border-white/10 bg-[#0d0d18] p-6 transition hover:border-red-500/40">
          <Mic className="h-6 w-6 text-red-400" />
          <div className="mt-3 font-bold">Stream Recordings</div>
          <div className="text-xs text-white/50">Past live broadcasts and replays.</div>
        </Link>
        <Link to="/admin/content" search={{ tab: "distribution", type: undefined }} className="rounded-2xl border border-white/10 bg-[#0d0d18] p-6 transition hover:border-cyan-500/40">
          <Disc3 className="h-6 w-6 text-cyan-400" />
          <div className="mt-3 font-bold">Distribution Queue</div>
          <div className="text-xs text-white/50">Review artist release submissions.</div>
        </Link>
      </div>
    </SectionPage>
  );
}
