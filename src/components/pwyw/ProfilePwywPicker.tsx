import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { DollarSign, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SignedImg } from "@/components/ui/signed-img";
import { getMyPwywStore, savePwywProduct } from "@/lib/pwyw.functions";
import { defaultSuggestedPrices, parseUsdToCents, PWYW_MAX_CENTS } from "@/lib/pwyw";
import { pwywTypeForCount } from "@/lib/pwyw-profile";

type Track = { id: string; title: string; cover_url: string | null; audio_url: string | null };

/** Owner-only: pick any of your songs and publish them as a Pay What You Want single, EP or album. */
export function ProfilePwywPicker({ tracks }: { tracks: Track[] }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"single" | "ep" | "album">("single");
  const [min, setMin] = useState("1.00");
  const qc = useQueryClient();
  const store = useQuery({ queryKey: ["my-pwyw-store"], queryFn: () => getMyPwywStore(), enabled: open });
  const save = useServerFn(savePwywProduct);
  const sellable = tracks.filter((t) => t.audio_url);

  const toggle = (id: string) => setSelected((cur) => {
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    setType(pwywTypeForCount(next.length));
    return next;
  });

  const publish = useMutation({
    mutationFn: async () => {
      const minCents = parseUsdToCents(min);
      if (minCents === null || minCents < 100) throw new Error("Minimum price must be at least $1.00");
      const chosen = sellable.filter((t) => selected.includes(t.id));
      const first = chosen[0];
      if (!first) throw new Error("Select at least one song");
      const artwork = chosen.find((t) => t.cover_url)?.cover_url ?? null;
      if (!artwork) throw new Error("Choose at least one song that has artwork");
      return save({ data: {
        title: title.trim() || first.title,
        description: "",
        productType: type,
        artworkUrl: artwork,
        releaseId: null,
        enabled: true,
        status: "published",
        minPriceCents: minCents,
        maxPriceCents: PWYW_MAX_CENTS,
        suggestedPricesCents: defaultSuggestedPrices(minCents, PWYW_MAX_CENTS),
        trackIds: chosen.map((t) => t.id),
      } });
    },
    onSuccess: () => {
      toast.success("Now on Pay What You Want — listeners can buy it from your profile");
      setOpen(false); setSelected([]); setTitle("");
      void qc.invalidateQueries({ queryKey: ["pwyw-products"] });
      void qc.invalidateQueries({ queryKey: ["my-pwyw-store"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not publish"),
  });

  const singleInvalid = type === "single" && selected.length !== 1;
  return <>
    <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="min-h-10"><DollarSign />Sell with Pay What You Want</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Pay What You Want</DialogTitle>
          <DialogDescription>Pick one song for a single, or several songs for an EP or album. Listeners choose their price on your profile.</DialogDescription>
        </DialogHeader>
        {store.isLoading ? <div className="flex justify-center py-6"><Loader2 className="animate-spin text-primary" /></div>
        : store.data && !store.data.canSell ? <div className="space-y-3 text-sm"><p>Selling music with Pay What You Want is included with Artist Pro and the Label Plan.</p><Button asChild><Link to="/pricing">See plans</Link></Button></div>
        : sellable.length === 0 ? <p className="text-sm text-muted-foreground">Upload a song first, then come back to sell it.</p>
        : <div className="space-y-4">
          <ul className="max-h-64 space-y-1 overflow-y-auto rounded-lg border p-2">
            {sellable.map((t) => <li key={t.id}><label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted/40">
              <input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggle(t.id)} className="h-4 w-4" />
              {t.cover_url ? <SignedImg src={t.cover_url} alt="" data-crop="cover" className="tv-square-artwork h-9 w-9 rounded object-cover" /> : <span className="h-9 w-9 rounded bg-muted" />}
              <span className="truncate text-sm">{t.title}</span>
            </label></li>)}
          </ul>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Release type">
            {(["single", "ep", "album"] as const).map((v) => <Button key={v} type="button" role="radio" aria-checked={type === v} variant={type === v ? "default" : "outline"} onClick={() => setType(v)}>{v === "ep" ? "EP" : v === "single" ? "Single" : "Album"}</Button>)}
          </div>
          {type !== "single" && <div className="space-y-1"><label htmlFor="pwyw-quick-title" className="text-sm font-medium">{type === "ep" ? "EP" : "Album"} title</label><Input id="pwyw-quick-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="Name your release" /></div>}
          <div className="space-y-1"><label htmlFor="pwyw-quick-min" className="text-sm font-medium">Minimum price (USD)</label><Input id="pwyw-quick-min" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} /></div>
          {singleInvalid && selected.length > 1 && <p className="text-sm text-destructive">A single has exactly one song — choose EP or Album.</p>}
          <Button className="h-11 w-full" disabled={!selected.length || singleInvalid || publish.isPending} onClick={() => publish.mutate()}>{publish.isPending ? <Loader2 className="animate-spin" /> : <DollarSign />}Publish to my profile</Button>
          <p className="text-center text-xs text-muted-foreground">Edit or remove releases anytime in <Link to="/music-sales" className="underline">Music Sales</Link>.</p>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
