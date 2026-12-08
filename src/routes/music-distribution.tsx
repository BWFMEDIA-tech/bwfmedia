import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Minus, Radio, Swords, BarChart3, Users, Mic2, Disc3, Heart, Store, ArrowRight } from "lucide-react";
import { TUNEVIO_PLANS } from "@/lib/tunevio-subscriptions.functions";
import { DSP_PLATFORMS } from "@/lib/distribution.functions";
import { getPlanTrialDays } from "@/lib/trial";

const URL = "https://tunevio.com/music-distribution";
const TITLE = "Best Music Distribution for Independent Artists | Tunevio";
const DESC = "Free music distribution plus artist profiles, streaming, live events, Mic Drop Arena battles and analytics. Compare Tunevio with DistroKid, TuneCore and more.";

const FAQS = [
  { q: "Is Tunevio free music distribution?", a: "Yes. The Artist Starter plan is $0 per month and lets you upload up to 5 songs, build an artist profile, stream on Tunevio and submit releases for distribution review. Artist Pro and Label plans add more tools." },
  { q: "Is Tunevio a DistroKid alternative?", a: "Tunevio combines release submission with an artist home: a streaming profile, fan discovery, live stages, Mic Drop Arena battles, memberships and analytics. Compare each service's current official pricing and store list before choosing." },
  { q: "Which stores can I target?", a: `When you submit a release you can select ${DSP_PLATFORMS.map((d) => d.label).join(", ")}. Every release is reviewed by the Tunevio team before delivery, and delivery status appears in your dashboard.` },
  { q: "How do music royalties work on Tunevio?", a: "Plays on Tunevio are recorded as stream events; only verified, non-suspicious streams count toward artist earnings. Fan payments from the Pay What You Want store, tips and merchandise also show in your Earnings dashboard." },
  { q: "How does Tunevio work?", a: "Create a free artist account, upload your music, set up your profile and submit releases. Then grow your audience with live streams, battles, the Mic Drop Arena and fan engagement tools." },
  { q: "Do I keep the rights to my music?", a: "Tunevio does not take ownership of your recordings. You confirm you hold the rights when you upload, and the Music Rights section helps you track registrations with organizations like ASCAP, BMI and The MLC." },
];

export const Route = createFileRoute("/music-distribution")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }) },
      { type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", name: "Tunevio", url: "https://tunevio.com", logo: "https://tunevio.com/favicon.ico", sameAs: ["https://instagram.com/bwfmediatv", "https://youtube.com/@bwfmedia", "https://x.com/bwfmediatv"] }) },
    ],
  }),
  component: MusicDistributionPage,
});

const PLAN_FEATURES = {
  artist_starter: ["Upload up to 5 songs", "Artist profile & streaming", "Submit releases for distribution review", "Basic analytics", "Battle Arena entry"],
  artist_pro: ["Everything in Starter", "Advanced analytics: countries, cities, top tracks", "Pay What You Want music store", "Promotional boosts & scheduled live events", "Priority support"],
  label_plan: ["Everything in Artist Pro", "Manage multiple artists", "Label Command Center & roster invites", "Team roles & combined earnings"],
} as const;

const ADVANTAGES = [
  { icon: Users, t: "Independent artist profiles", d: "A cinematic profile with real monthly listeners, followers and your catalog." },
  { icon: Disc3, t: "Music streaming", d: "Fans stream your songs directly on Tunevio — not just a link out." },
  { icon: Heart, t: "Artist discovery", d: "Charts, live directory and home feeds put new artists in front of listeners." },
  { icon: Radio, t: "Live events", d: "Go live on video or audio stages and invite guests on stage." },
  { icon: Mic2, t: "Mic Drop Arena", d: "Book open-mic slots and perform for a live audience." },
  { icon: Swords, t: "Music battles", d: "Song battles and 1v1 freestyle battles with live fan voting." },
  { icon: Store, t: "Memberships & fan payments", d: "Pay What You Want music sales, tips and an artist merch store." },
  { icon: BarChart3, t: "Analytics", d: "Verified stream counts, listener countries and audience growth." },
];

// Competitor rows: only qualitative, verifiable statements. Prices change often, so we link to official pages.
const COMPETITORS = [
  { name: "DistroKid", url: "https://distrokid.com/pricing/" },
  { name: "TuneCore", url: "https://www.tunecore.com/pricing" },
  { name: "UnitedMasters", url: "https://unitedmasters.com/pricing" },
  { name: "CD Baby", url: "https://cdbaby.com/pricing/" },
  { name: "LANDR", url: "https://www.landr.com/pricing/" },
];

const ROWS: Array<{ f: string; tunevio: boolean }> = [
  { f: "Built-in streaming artist profile", tunevio: true },
  { f: "Live video & audio stages", tunevio: true },
  { f: "Music battles with fan voting", tunevio: true },
  { f: "Open-mic arena booking", tunevio: true },
  { f: "Pay What You Want fan store", tunevio: true },
];

const usd = (c: number) => (c === 0 ? "$0" : `$${(c / 100).toFixed(2)}`);

function MusicDistributionPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="relative overflow-hidden px-5 pt-16 pb-14 sm:pt-24">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,var(--brand-blue),transparent_70%)] opacity-25" />
        <div className="relative mx-auto max-w-4xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-brand-cyan">Music distribution for independent artists</p>
          <h1 className="mt-4 font-display text-4xl font-bold leading-tight text-brand-silver sm:text-6xl">The best music distribution is the one that builds your audience</h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">Start with free music distribution, then grow on a platform made for artists — streaming profiles, live stages, battles, fan payments and real analytics in one place.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/signup" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 font-semibold text-primary-foreground shadow-[0_0_30px_-8px_var(--brand-cyan)]">Start Free <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/signup" className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-card/40 px-7 font-semibold backdrop-blur">Create Artist Account</Link>
            <a href="#plans" className="inline-flex h-12 items-center justify-center rounded-full px-7 font-semibold text-brand-cyan">Compare Artist Plans</a>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12" aria-labelledby="why">
        <h2 id="why" className="text-center font-display text-3xl font-bold text-brand-silver">Why artists choose Tunevio as a DistroKid alternative</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-muted-foreground">Most distributors stop at delivery. Tunevio gives your music a home where fans can listen, watch you live and support you directly.</p>
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ADVANTAGES.map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-2xl border border-border/60 bg-card/40 p-5 backdrop-blur">
              <Icon className="h-6 w-6 text-brand-cyan" aria-hidden />
              <h3 className="mt-3 font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="plans" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-12" aria-labelledby="plans-h">
        <h2 id="plans-h" className="text-center font-display text-3xl font-bold text-brand-silver">Artist plans</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {(Object.keys(PLAN_FEATURES) as Array<keyof typeof PLAN_FEATURES>).map((id) => {
            const plan = TUNEVIO_PLANS[id]; const trial = getPlanTrialDays(id);
            return (
              <div key={id} className={`flex flex-col rounded-2xl border p-6 backdrop-blur ${id === "artist_pro" ? "border-brand-cyan bg-card/70" : "border-border/60 bg-card/40"}`}>
                <h3 className="text-lg font-semibold">{plan.label}</h3>
                <p className="mt-2"><span className="text-4xl font-bold">{usd(plan.priceCents)}</span><span className="text-muted-foreground">/month</span></p>
                {trial > 0 && <p className="mt-1 text-xs text-brand-cyan">{trial}-day free trial · card required</p>}
                <ul className="mt-5 flex-1 space-y-2 text-sm">
                  {PLAN_FEATURES[id].map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" aria-hidden />{f}</li>)}
                </ul>
                <Link to={id === "artist_starter" ? "/signup" : "/pricing"} className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground">{id === "artist_starter" ? "Start Free" : "Choose plan"}</Link>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-center text-sm text-muted-foreground">Full details on the <Link to="/pricing" className="text-brand-cyan underline">pricing page</Link>.</p>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12" aria-labelledby="compare">
        <h2 id="compare" className="text-center font-display text-3xl font-bold text-brand-silver">Tunevio vs DistroKid, TuneCore, UnitedMasters, CD Baby and LANDR</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-muted-foreground">Distributor prices and royalty terms change often, so we link to each company's official pricing instead of quoting numbers that may be out of date. Below: what Tunevio includes beyond release delivery.</p>
        <div className="mt-8 overflow-x-auto rounded-2xl border border-border/60 bg-card/40 backdrop-blur">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">Tunevio feature comparison</caption>
            <thead><tr className="border-b border-border/60 text-left"><th scope="col" className="p-4">Feature</th><th scope="col" className="p-4 text-brand-cyan">Tunevio</th></tr></thead>
            <tbody>
              <tr className="border-b border-border/40"><th scope="row" className="p-4 text-left font-medium">Starting price</th><td className="p-4">$0/month (Artist Starter)</td></tr>
              <tr className="border-b border-border/40"><th scope="row" className="p-4 text-left font-medium">Store targets</th><td className="p-4">{DSP_PLATFORMS.map((d) => d.label).join(", ")} — reviewed before delivery</td></tr>
              <tr className="border-b border-border/40"><th scope="row" className="p-4 text-left font-medium">Starter limits</th><td className="p-4">Up to 5 songs; upgrade to Artist Pro for more</td></tr>
              {ROWS.map((r) => <tr key={r.f} className="border-b border-border/40"><th scope="row" className="p-4 text-left font-medium">{r.f}</th><td className="p-4">{r.tunevio ? <Check className="h-5 w-5 text-brand-cyan" aria-label="Included" /> : <Minus className="h-5 w-5" aria-label="Not included" />}</td></tr>)}
            </tbody>
          </table>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {COMPETITORS.map((c) => <a key={c.name} href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="rounded-full border border-border/60 px-4 py-2 text-sm text-muted-foreground hover:text-foreground">{c.name} official pricing ↗</a>)}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-12" aria-labelledby="faq">
        <h2 id="faq" className="text-center font-display text-3xl font-bold text-brand-silver">Music distribution FAQ</h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((f) => (
            <details key={f.q} className="rounded-xl border border-border/60 bg-card/40 p-5 backdrop-blur">
              <summary className="cursor-pointer font-semibold">{f.q}</summary>
              <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="px-5 pt-6 pb-20 text-center">
        <h2 className="font-display text-3xl font-bold text-brand-silver">Release your music. Build your audience.</h2>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/signup" className="inline-flex h-12 items-center justify-center rounded-full bg-primary px-7 font-semibold text-primary-foreground">Create Artist Account</Link>
          <Link to="/pricing" className="inline-flex h-12 items-center justify-center rounded-full border border-border px-7 font-semibold">Compare Artist Plans</Link>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">Explore <Link to="/charts" className="text-brand-cyan underline">charts</Link>, <Link to="/live" className="text-brand-cyan underline">live stages</Link> and <Link to="/play" className="text-brand-cyan underline">music battles</Link>.</p>
      </section>
    </main>
  );
}
