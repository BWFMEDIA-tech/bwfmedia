import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Clock, Crown, Flame, MicVocal, Search, X } from "lucide-react";
import takeOffLogo from "@/assets/tunevio-no-cosign-takeoff.webp.asset.json";
import { MicDropFrame, MicDropFrameSkeleton } from "@/components/mic-drops/MicDropFrame";
import { MicDropReel } from "@/components/mic-drops/MicDropReel";
import { useAuth } from "@/lib/auth-context";
import { hasArtistTools } from "@/lib/artist-navigation";
import { listMicDrops } from "@/lib/mic-drops.functions";
import { MIC_DROP_SORTS, MIC_DROP_TABS, defaultMicDropSort, type MicDropSort, type MicDropTab } from "@/lib/mic-drops";

const searchSchema = z.object({
  tab: z.enum(MIC_DROP_TABS).optional().catch(undefined),
  sort: z.enum(MIC_DROP_SORTS).optional().catch(undefined),
  q: z.string().trim().max(60).optional().catch(undefined),
  /** Mic Drop open in the in-page viewer. */
  v: z.string().uuid().optional().catch(undefined),
});

const TITLE = "Mic Drop Gallery — Real Artists. Real Bars. | TUNEVIO";
const DESCRIPTION = "Watch Tunevio Mic Drop freestyles from independent artists. Real artists, real bars, real recognition. No co-sign, just take off.";

export const Route = createFileRoute("/mic-drops")({
  validateSearch: (s: Record<string, unknown>) => searchSchema.parse(s),
  component: MicDropGalleryPage,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tunevio.com/mic-drops" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tunevio.com/mic-drops" }],
  }),
});

const TABS: { key: MicDropTab; label: string; icon: typeof Clock }[] = [
  { key: "latest", label: "Latest", icon: Clock },
  { key: "trending", label: "Trending", icon: Flame },
];
const SORT_LABELS: Record<MicDropSort, string> = { newest: "Newest", oldest: "Oldest", most_likes: "Most likes" };

function MicDropGalleryPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/mic-drops" });
  const auth = useAuth();
  const fetchPage = useServerFn(listMicDrops);
  const tab = search.tab ?? "latest";
  const sort = search.sort ?? defaultMicDropSort(tab);
  const q = search.q ?? "";

  const [term, setTerm] = useState(q);
  useEffect(() => { setTerm(q); }, [q]);
  useEffect(() => {
    const next = term.trim();
    if (next === q) return;
    const timer = setTimeout(() => {
      void navigate({ search: prev => ({ ...prev, q: next || undefined }), replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [term, q, navigate]);

  const gallery = useInfiniteQuery({
    queryKey: ["mic-drops", tab, sort, q],
    queryFn: ({ pageParam }) => fetchPage({ data: { tab, sort, q: q || undefined, offset: pageParam } }),
    initialPageParam: 0,
    getNextPageParam: last => last.nextOffset ?? undefined,
    staleTime: 60_000,
  });
  const items = gallery.data?.pages.flatMap(p => p.items) ?? [];
  const total = gallery.data?.pages[0]?.total ?? 0;

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = gallery;
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
    }, { rootMargin: "600px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const artist = hasArtistTools(auth.roles);

  const router = useRouter();
  const qc = useQueryClient();
  const playing = search.v ? items.find(item => item.id === search.v) : undefined;
  const openedHere = useRef(false), likeChanged = useRef(false);
  const openReel = (id: string) => {
    openedHere.current = true;
    void navigate({ search: prev => ({ ...prev, v: id }), resetScroll: false });
  };
  const closeReel = () => {
    if (likeChanged.current) { likeChanged.current = false; void qc.invalidateQueries({ queryKey: ["mic-drops"] }); }
    // Opened from a card: step back so the gallery is not left twice in the history.
    if (openedHere.current) { openedHere.current = false; router.history.back(); }
    else void navigate({ search: prev => ({ ...prev, v: undefined }), replace: true, resetScroll: false });
  };

  return (
    <div className="micdrop-page">
      <header className="micdrop-hero">
        <div className="micdrop-sparks" aria-hidden="true" />
        <img src={takeOffLogo.url} alt="Tunevio No Co-Sign Take Off" width={220} height={220} decoding="async" fetchPriority="high" className="micdrop-hero-logo" />
        <div className="micdrop-hero-copy">
          <h1 className="micdrop-title"><span className="micdrop-title-gold">Mic</span> <span className="micdrop-title-chrome">Drop</span><span className="micdrop-title-sub">Gallery</span></h1>
          <p className="micdrop-tagline">Real artists. Real bars. Real recognition.</p>
        </div>
        <MicVocal className="micdrop-hero-mic" aria-hidden="true" />
      </header>

      <div className="micdrop-toolbar">
        <div className="micdrop-tabs" role="tablist" aria-label="Mic Drop lists">
          {TABS.map(t => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="micdrop-tab"
              onClick={() => void navigate({ search: prev => ({ ...prev, tab: t.key === "latest" ? undefined : t.key, sort: undefined }) })}>
              <t.icon aria-hidden="true" />{t.label}
            </button>
          ))}
        </div>
        <label className="micdrop-search">
          <span className="sr-only">Search artists</span>
          <input type="search" value={term} onChange={e => setTerm(e.target.value)} placeholder="Search artists..." maxLength={60} enterKeyHint="search" />
          {term ? <button type="button" aria-label="Clear search" onClick={() => setTerm("")}><X aria-hidden="true" /></button> : <Search aria-hidden="true" />}
        </label>
        <label className="micdrop-sort">
          <span>Sort by:</span>
          <select aria-label="Sort Mic Drops" value={sort} onChange={e => {
            const value = e.target.value as MicDropSort;
            void navigate({ search: prev => ({ ...prev, sort: value === defaultMicDropSort(tab) ? undefined : value }) });
          }}>
            {MIC_DROP_SORTS.map(s => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
          </select>
        </label>
      </div>

      <main className="micdrop-main" aria-busy={gallery.isPending}>
        {gallery.isPending ? (
          <div className="micdrop-grid">{Array.from({ length: 6 }, (_, i) => <MicDropFrameSkeleton key={i} />)}</div>
        ) : gallery.isError ? (
          <div className="micdrop-empty" role="alert">
            <p>The Mic Drop Gallery could not load.</p>
            <button type="button" className="micdrop-cta" onClick={() => void gallery.refetch()}>Try again</button>
          </div>
        ) : items.length === 0 ? (
          <div className="micdrop-empty">
            <MicVocal aria-hidden="true" />
            <p>{q ? `No Mic Drops match "${q}".` : tab === "trending" ? "No Mic Drops are trending right now." : "No Mic Drops have been approved yet."}</p>
            {q ? <button type="button" className="micdrop-cta" onClick={() => setTerm("")}>Clear search</button>
              : tab === "trending" ? <button type="button" className="micdrop-cta" onClick={() => void navigate({ search: prev => ({ ...prev, tab: undefined, sort: undefined }) })}>See latest</button>
              : <span className="micdrop-empty-note">Approved submissions appear here.</span>}
          </div>
        ) : (
          <>
            <p className="sr-only" role="status">{total} Mic Drop{total === 1 ? "" : "s"}</p>
            <div className="micdrop-grid">
              {items.map((item, i) => <MicDropFrame key={item.id} item={item} eager={i < 3} onPlay={openReel} />)}
              {isFetchingNextPage && Array.from({ length: 3 }, (_, i) => <MicDropFrameSkeleton key={`more-${i}`} />)}
            </div>
            <div ref={sentinel} />
            {hasNextPage && !isFetchingNextPage && (
              <div className="micdrop-more"><button type="button" className="micdrop-cta" onClick={() => void fetchNextPage()}>Load more</button></div>
            )}
          </>
        )}
      </main>

      <section className="micdrop-submit" aria-labelledby="micdrop-submit-title">
        <div className="micdrop-submit-side">
          <MicVocal aria-hidden="true" />
          <p><span>This isn't just a stage</span><strong>It's a take off</strong><small>No co-sign. Just consistency.</small></p>
        </div>
        <div className="micdrop-submit-main">
          <h2 id="micdrop-submit-title"><span>Your mic is</span> Your take off</h2>
          {!auth.user && !auth.loading ? <Link to="/login" className="micdrop-cta">Submit your Mic Drop</Link>
            : artist ? <Link to="/videos" search={{ upload: true, type: "mic_drop" }} className="micdrop-cta">Submit your Mic Drop</Link>
            : <Link to="/signup" className="micdrop-cta" aria-disabled={auth.loading || auth.rolesLoading}>Submit your Mic Drop</Link>}
          {auth.user && !auth.rolesLoading && !artist && <p className="micdrop-submit-note">Mic Drops are submitted from an artist account.</p>}
        </div>
        <div className="micdrop-submit-side micdrop-submit-right">
          <ul><li>Get featured.</li><li>Get heard.</li><li>Get recognized.</li></ul>
          <Crown aria-hidden="true" />
        </div>
      </section>
      {playing && <MicDropReel item={playing} onClose={closeReel} onLiked={() => { likeChanged.current = true; }} />}
    </div>
  );
}
