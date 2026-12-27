import { useRef, useState } from "react";
import { Download, ImagePlus, Loader2, Share2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { SignedImg } from "@/components/ui/signed-img";
import { stagePromoGroups, useStagePromoPresence } from "@/lib/stage-promo";
import type { StageParticipant } from "@/lib/useStageState";
import logo from "@/assets/tunevio-live-share-logo.png.asset.json";

export function StagePromoCard({ streamId, participants, moderatorIds, primaryHostId }: {
  streamId: string; participants: StageParticipant[]; moderatorIds: ReadonlySet<string>; primaryHostId?: string | null;
}) {
  const connected = useStagePromoPresence(streamId);
  const groups = stagePromoGroups(participants, connected, moderatorIds, primaryHostId);
  const count = groups.hosts.length + groups.moderators.length + groups.guests.length;
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Live on Tunevio");
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<{ key: string; file: File } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const key = JSON.stringify([title, groups]);
  const latestKey = useRef(key);
  latestKey.current = key;
  const ready = prepared?.key === key ? prepared.file : null;
  async function prepare() {
    if (busy || !card.current || !count) return null;
    setBusy(true);
    const currentKey = key;
    try {
      const node = card.current;
      await document.fonts.ready;
      // SignedImg may still be resolving its source. Do not export missing photos.
      const deadline = Date.now() + 12_000;
      while ([...node.querySelectorAll("img")].some((image) => !image.complete || !image.naturalWidth)) {
        if (Date.now() > deadline) throw new Error("Photos are still loading");
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      const { toBlob } = await import("html-to-image");
      const blob = await toBlob(node, { pixelRatio: 1, canvasWidth: 1080, canvasHeight: 1920, cacheBust: false });
      if (!blob || latestKey.current !== currentKey) throw new Error("The stage changed. Prepare a fresh image.");
      const file = new File([blob], "tunevio-stage-promo.png", { type: "image/png" });
      setPrepared({ key: currentKey, file });
      return file;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not prepare the image. Try again.");
      return null;
    } finally { setBusy(false); }
  }
  async function download() {
    const file = ready ?? await prepare();
    if (!file) return;
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  async function share() {
    if (!ready || !navigator.canShare?.({ files: [ready] })) return;
    try { await navigator.share({ files: [ready], title }); }
    catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) toast.error("Sharing is unavailable. Download the image instead.");
    }
  }
  return <>
    <Button variant="outline" className="col-span-2 h-11 gap-2 border-brand-cyan/40 text-brand-cyan sm:col-span-1" onClick={() => setOpen(true)}><ImagePlus className="h-4 w-4" />Stage Promo</Button>
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) setPrepared(null); }}>
      <DialogContent className="stage-promo-dialog flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md flex-col overflow-hidden p-0 [&>button]:right-3 [&>button]:top-3 [&>button]:grid [&>button]:h-11 [&>button]:w-11 [&>button]:place-items-center [&>button]:bg-muted [&>button]:opacity-100 [&>button>svg]:h-6 [&>button>svg]:w-6">
        <div className="shrink-0 border-b border-border p-5 pr-16"><DialogTitle>Stage Promo</DialogTitle><DialogDescription className="mt-1">Vertical · 1080 × 1920</DialogDescription></div>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4">
          <label className="mb-4 block text-sm font-medium">Promo title<input className="mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-base" value={title} maxLength={70} onChange={(event) => setTitle(event.target.value)} /></label>
          {count ? <div ref={card} className={`stage-promo-poster ${count > 12 ? "stage-promo-dense" : ""}`} aria-label="Vertical stage promotion image">
            <header><img src={logo.url} alt="TUNEVIO" /><span className="stage-promo-live">LIVE ON STAGE</span><h2>{title.trim() || "Live on Tunevio"}</h2></header>
            <div className="stage-promo-people">
              {Object.entries(groups).map(([role, people]) => people.length ? <section key={role} className={`stage-promo-${role}`}>
                <h3>{role === "hosts" ? "Hosts" : role === "moderators" ? "Moderators" : "Guests"}</h3>
                <div className="stage-promo-grid">{people.map((person) => <PromoPerson key={person.user_id} person={person} />)}</div>
              </section> : null)}
            </div>
            <footer>Music. Culture. Community.<strong>TUNEVIO</strong></footer>
          </div> : <p className="py-12 text-center text-muted-foreground">No connected hosts, moderators, or guests on stage yet.</p>}
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-border p-4">
          <Button variant="outline" disabled={busy || !count} onClick={download}>{busy ? <Loader2 className="animate-spin" /> : <Download />}Download</Button>
          {ready && typeof navigator !== "undefined" && navigator.canShare?.({ files: [ready] }) ? <Button onClick={share}><Share2 />Share Image</Button> : <Button disabled={busy || !count || !!ready} onClick={() => { void prepare(); }}>{busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}{ready ? "Image Ready" : "Prepare Image"}</Button>}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
function PromoPerson({ person }: { person: StageParticipant }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <div className="stage-promo-person"><div className="stage-promo-photo">
    {person.avatar_url && failed !== person.avatar_url ? <SignedImg key={person.avatar_url} src={person.avatar_url} displayWidth={360} loading="eager" alt={person.display_name ?? "Stage member"} onError={() => setFailed(person.avatar_url ?? null)} /> : <UserRound aria-label="No profile photo" />}
  </div><p>{person.display_name ?? "Stage member"}</p></div>;
}