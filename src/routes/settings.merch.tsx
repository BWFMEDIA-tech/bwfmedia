import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShoppingBag, RefreshCw, ExternalLink, Star, Unplug, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { SettingsShell, Card } from "@/components/settings/SettingsShell";
import {
  getMyShopifyStore,
  syncShopifyProducts,
  disconnectShopifyStore,
  toggleProductFeatured,
  startShopifyInstall,
} from "@/lib/merch.functions";

export const Route = createFileRoute("/settings/merch")({
  head: () => ({
    meta: [
      { title: "Shopify Merch | Tunevio" },
      { name: "description", content: "Connect your Shopify store and showcase merchandise directly on your Tunevio artist profile." },
      { property: "og:title", content: "Shopify Merch | Tunevio" },
      { property: "og:description", content: "Connect your Shopify store and showcase merchandise directly on your Tunevio artist profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({ connected: s["connected"] === "1" || s["connected"] === 1 }),
  component: MerchPage,
});

function MerchPage() {
  const { user } = useAuth();
  const search = useSearch({ from: "/settings/merch" });
  const qc = useQueryClient();
  const fetchStore = useServerFn(getMyShopifyStore);
  const syncFn = useServerFn(syncShopifyProducts);
  const disconnectFn = useServerFn(disconnectShopifyStore);
  const featureFn = useServerFn(toggleProductFeatured);

  const { data, isLoading } = useQuery({
    queryKey: ["my-shopify-store"],
    queryFn: () => fetchStore(),
    enabled: !!user,
  });

  useEffect(() => {
    if (search.connected) toast.success("Shopify store connected!");
  }, [search.connected]);

  const sync = useMutation({
    mutationFn: () => syncFn(),
    onSuccess: (r) => {
      toast.success(`Synced ${r.synced} products`);
      qc.invalidateQueries({ queryKey: ["my-shopify-store"] });
      qc.invalidateQueries({ queryKey: ["artist-merch"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Sync failed"),
  });

  const disconnect = useMutation({
    mutationFn: () => disconnectFn(),
    onSuccess: () => {
      toast.success("Shopify store disconnected");
      qc.invalidateQueries({ queryKey: ["my-shopify-store"] });
      qc.invalidateQueries({ queryKey: ["artist-merch"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Disconnect failed"),
  });

  const feature = useMutation({
    mutationFn: (v: { productId: string; featured: boolean }) => featureFn({ data: v }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-shopify-store"] });
      qc.invalidateQueries({ queryKey: ["artist-merch"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not update featured status"),
  });

  if (isLoading) {
    return (
      <div className="grid h-64 place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data?.store) return <ConnectCard userId={user?.id} configured={data?.configured ?? true} />;

  const products = data.products;
  return (
    <SettingsShell title="Shopify Merch" blurb="Your Shopify catalog, live on your Tunevio artist profile.">
      <Card icon={<ShoppingBag className="h-4 w-4 text-brand-cyan" />} title={data.store.shop_name ?? data.store.shop_domain}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground">
            <div>Domain: <span className="text-foreground">{data.store.shop_domain}</span></div>
            <div>Last synced: {data.store.last_synced_at ? new Date(data.store.last_synced_at).toLocaleString() : "—"}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <a href={`https://${data.store.shop_domain}/admin`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5" /> Shopify admin
              </a>
            </Button>
            <Button size="sm" onClick={() => sync.mutate()} disabled={sync.isPending}>
              {sync.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Sync products
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                if (confirm("Disconnect your Shopify store from your Tunevio profile?")) disconnect.mutate();
              }}
              disabled={disconnect.isPending}
            >
              <Unplug className="h-3.5 w-3.5" /> Disconnect
            </Button>
          </div>
        </div>
      </Card>

      <Card title={`Products (${products.length})`}>
        {products.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No products synced yet. Click <strong>Sync products</strong> to pull from Shopify.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p: any) => (
              <div key={p.id} className="overflow-hidden rounded-lg border border-border bg-card">
                <div className="aspect-square w-full bg-muted">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="grid h-full w-full place-items-center">
                      <ShoppingBag className="h-8 w-8 text-muted-foreground/40" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <div className="truncate text-sm font-semibold">{p.title}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {fmt(p.min_price_cents, p.currency)}
                    {p.max_price_cents > p.min_price_cents ? ` – ${fmt(p.max_price_cents, p.currency)}` : ""}
                  </div>
                  <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {p.total_inventory ?? 0} in stock · {p.is_published ? "Published" : "Draft"}
                  </div>
                  <button
                    type="button"
                    onClick={() => feature.mutate({ productId: p.id, featured: !p.is_featured })}
                    className={`mt-2 inline-flex w-full items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[11px] uppercase tracking-wider transition-colors ${
                      p.is_featured
                        ? "border-brand-cyan/60 bg-brand-cyan/10 text-brand-cyan"
                        : "border-border text-muted-foreground hover:bg-muted/40"
                    }`}
                  >
                    <Star className={`h-3 w-3 ${p.is_featured ? "fill-brand-cyan" : ""}`} />
                    {p.is_featured ? "Featured" : "Feature on profile"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </SettingsShell>
  );
}

function fmt(cents: number, currency: string | null) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD" }).format((cents || 0) / 100);
}

function ConnectCard({ userId, configured }: { userId?: string; configured: boolean }) {
  const [shop, setShop] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const startInstall = useServerFn(startShopifyInstall);

  async function connect(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || submitting) return;
    const clean = shop.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const full = clean.endsWith(".myshopify.com") ? clean : `${clean}.myshopify.com`;
    setSubmitting(true);
    try {
      const { authUrl } = await startInstall({ data: { shop: full, origin: window.location.origin } });
      window.location.href = authUrl;
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to start Shopify connection");
      setSubmitting(false);
    }
  }

  return (
    <SettingsShell title="Shopify Merch" blurb="Connect your Shopify store to display merch on your Tunevio artist profile.">
      <Card icon={<ShoppingBag className="h-4 w-4 text-brand-cyan" />} title="Connect Shopify">
        {!configured && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-brand-cyan/30 bg-brand-cyan/5 p-3 text-xs text-muted-foreground">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-cyan" />
            <div>
              Shopify app credentials (<span className="text-foreground">SHOPIFY_API_KEY</span> and{" "}
              <span className="text-foreground">SHOPIFY_API_SECRET</span>) need to be added in Project Settings before stores can authorize.
            </div>
          </div>
        )}
        <form onSubmit={connect} className="space-y-3">
          <label htmlFor="shopify-store-domain" className="block text-xs uppercase tracking-wider text-muted-foreground">
            Your Shopify store
          </label>
          <div className="flex overflow-hidden rounded-md border border-input bg-background">
            <input
              id="shopify-store-domain"
              value={shop}
              onChange={(e) => setShop(e.target.value)}
              placeholder="yourstore"
              className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground/50 sm:text-sm"
              required
            />
            <span className="grid shrink-0 place-items-center border-l border-input bg-muted/40 px-3 text-xs text-muted-foreground">
              .myshopify.com
            </span>
          </div>
          <Button type="submit" className="w-full" disabled={!userId || !shop.trim() || submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Connect with Shopify
          </Button>
          <p className="text-xs text-muted-foreground">
            You will be redirected to Shopify to authorize Tunevio. We sync your product catalog and display it on your artist profile — fans check out directly on your Shopify store.
          </p>
        </form>
      </Card>
    </SettingsShell>
  );
}