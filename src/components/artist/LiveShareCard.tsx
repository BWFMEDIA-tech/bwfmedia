import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Copy, Download, Mail, MessageCircle, Radio, Share2, Users, Music2, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import template from "@/assets/tunevio-live-card-single-label.png.asset.json";
import logo from "@/assets/tunevio-live-share-logo.png.asset.json";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { SignedImg } from "@/components/ui/signed-img";
import { liveShareDetails } from "./live-share";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  artistId: string;
  name: string;
  photo: string | null;
  title: string;
  handle?: string;
  genre?: string | null;
  viewers: number;
};

export function LiveShareCard({ open, onOpenChange, artistId, name, photo, title, handle, genre, viewers }: Props) {
  const card = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [busy, setBusy] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const details = liveShareDetails(artistId, name, title);

  const exportCard = async () => {
    if (!card.current) throw new Error("Card not ready");
    const node = card.current;
    await document.fonts.ready;
    await Promise.all(Array.from(node.querySelectorAll("img")).map(async (image) => {
      if (!image.complete) await image.decode();
      if (!image.naturalWidth) throw new Error("Photo not ready");
    }));
    const { toBlob } = await import("html-to-image");
    const blob = await toBlob(node, { pixelRatio: 1, cacheBust: false, width: 1144, height: 568, style: { transform: "none" } });
    if (!blob) throw new Error("Image unavailable");
    return new File([blob], "tunevio-live.png", { type: "image/png" });
  };
  useEffect(() => { setPhotoFailed(false); }, [photo]);
  useEffect(() => {
    if (!open) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setPreviewScale(entry.contentRect.width / 1144);
    });
    const timer = setTimeout(() => {
      const node = preview.current;
      if (node) { setPreviewScale(node.clientWidth / 1144); observer.observe(node); }
    }, 0);
    return () => { clearTimeout(timer); observer.disconnect(); };
  }, [open]);
  useEffect(() => {
    setPreparedFile(null);
    if (!open) return;
    let cancelled = false;
    // Prepare before the share tap: iOS requires the native sheet to open during the user gesture.
    const timer = setTimeout(() => {
      void exportCard().then((file) => { if (!cancelled) setPreparedFile(file); }).catch(() => {});
    }, 1200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [open, artistId, name, photo, title, handle, genre, viewers, photoFailed]);
  const download = async () => {
    setBusy(true);
    try {
      const file = preparedFile ?? await exportCard();
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url; link.download = file.name; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      toast.success("Live card saved");
    } catch { toast.error("Could not save the card. Try again once the photo loads."); }
    finally { setBusy(false); }
  };
  const share = async () => {
    setBusy(true);
    try {
      if (!navigator.share) {
        await navigator.clipboard.writeText(details.url);
        toast.success("Live profile link copied");
        return;
      }
      if (preparedFile && navigator.canShare?.({ files: [preparedFile] })) {
        await navigator.share({ files: [preparedFile], title, text: details.text });
      } else await navigator.share({ title, text: details.text, url: details.url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) toast.error("Could not open sharing. Use Text, Email or Copy Link instead.");
    } finally { setBusy(false); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(details.url); toast.success("Live profile link copied"); }
    catch { toast.error("Could not copy the link"); }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="live-share-dialog max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-6xl overflow-y-auto rounded-lg p-4 sm:p-6">
      <DialogTitle>Share Broadcast</DialogTitle>
      <DialogDescription className="sr-only">{name} — {title}</DialogDescription>
      <div ref={preview} className="live-share-preview">
      <div ref={card} className="live-share-card" style={{ transform: `scale(${previewScale})` }} aria-label="Live profile sharing card">
        <img className="live-share-template" src={template.url} alt="" />
        <img className="live-share-logo" src={logo.url} alt="TUNEVIO — Music, Culture, Community, Live" />
        <div className="live-share-identity">
          <div className="live-share-avatar">
            {photo && !photoFailed ? <SignedImg key={photo} src={photo} alt={name} loading="eager" displayWidth={360} onError={() => setPhotoFailed(true)} /> : <Radio className="h-14 w-14 text-primary" />}
          </div>
          <p className="live-share-name"><span>{name}</span><BadgeCheck className="live-share-artist-check" aria-label="Artist" /></p>
        </div>
        <div className="live-share-session">
          <span className="live-share-badge"><span /> LIVE NOW</span>
          <h2 className={title.length > 24 ? "live-share-long-title" : undefined}>{title} <Music2 className="live-share-title-icon" /></h2>
          <p className="live-share-invitation">Pull up and vibe with me.<br />New music. Real conversations.</p>
          <div className="live-share-meta">
            {genre && <span><Music2 /><span>{genre}<small>Genre</small></span></span>}
            <span><Radio /><span>Live<small>Session</small></span></span>
            <span><Users /><span>{viewers.toLocaleString()}<small>Watching</small></span></span>
          </div>
        </div>
        <div className="live-share-footer">
          <p>Watch, Connect & Grow on Tunevio</p>
          <p className="live-share-address"><Lock />{details.url.replace("https://", "")}</p>
        </div>
        <span className="sr-only">JOIN LIVE</span>
      </div>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Button asChild variant="outline"><a href={details.sms}><MessageCircle />Text</a></Button>
        <Button asChild variant="outline"><a href={details.email}><Mail />Email</a></Button>
        <Button variant="outline" onClick={download} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Download />}Save Card</Button>
        <Button variant="outline" onClick={copy}><Copy />Copy Link</Button>
      </div>
      <Button onClick={share} disabled={busy}><Share2 />{busy ? "Preparing…" : "Share Broadcast"}</Button>
    </DialogContent>
  </Dialog>;
}