import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site/SiteFooter";

const URL = "https://tunevio.com/sitemap";
const TITLE = "Sitemap | Tunevio";
const DESC = "Browse every public Tunevio page: music, live stages, Battle Arena, videos, artist tools, company info and legal policies.";

const groups: Array<{ title: string; links: Array<{ label: string; to: string }> }> = [
  { title: "Music & Streaming", links: [
    { label: "Home", to: "/home" }, { label: "Discover", to: "/discover" }, { label: "Charts", to: "/charts" },
    { label: "Artists", to: "/artists" }, { label: "Leaderboard", to: "/leaderboard" },
  ] },
  { title: "Live & Arena", links: [
    { label: "Live", to: "/live" }, { label: "Battle Arena", to: "/play" }, { label: "Ranks", to: "/play/ranks" },
    { label: "Events", to: "/events" },
  ] },
  { title: "Video & Media", links: [
    { label: "Music Videos", to: "/videos" }, { label: "Off Da Block", to: "/off-the-block" }, { label: "Studio Bookings", to: "/studio" },
  ] },
  { title: "Artists & Plans", links: [
    { label: "Sign Up", to: "/signup" }, { label: "Pricing", to: "/pricing" }, { label: "Distribution", to: "/distribution" },
  ] },
  { title: "Company", links: [
    { label: "About Tunevio", to: "/tunevio" }, { label: "Blog", to: "/blog" }, { label: "Contact", to: "/contact" },
  ] },
  { title: "Legal", links: [
    { label: "Legal Center", to: "/legal" },
    { label: "Privacy Policy", to: "/privacy" }, { label: "Terms of Service", to: "/terms" },
    { label: "Acceptable Use Policy", to: "/acceptable-use" }, { label: "DMCA Policy", to: "/dmca" },
    { label: "Creator Agreement", to: "/creator-agreement" }, { label: "Artist Submission Terms", to: "/artist-submission" },
    { label: "Refund Policy", to: "/refund-policy" }, { label: "Cookie Policy", to: "/cookie-policy" },
  ] },
];

export const Route = createFileRoute("/sitemap")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  component: SitemapPage,
});

function SitemapPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main className="mx-auto max-w-6xl px-6 py-12 md:px-12">
        <h1 className="font-display text-4xl font-bold md:text-5xl">Sitemap</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">Every public page on Tunevio in one place.</p>
        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <section key={g.title} className="rounded-xl border border-border bg-card p-6">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-brand-cyan">{g.title}</h2>
              <ul className="mt-4 space-y-2">
                {g.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-foreground/80 transition-colors hover:text-brand-cyan">{l.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <p className="mt-10 text-sm text-muted-foreground">
          For search engines: <a href="/sitemap.xml" className="text-brand-cyan underline">sitemap.xml</a>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
