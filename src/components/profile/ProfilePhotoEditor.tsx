import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { clampPhotoView, encodeProfilePhoto, photoDrawRect, photoFileProblem, photoSizeProblem, PROFILE_PHOTO, type PhotoView } from "@/lib/profile-photo";

const VIEW = 280;
const START: PhotoView = { zoom: 1, offset: { x: 0, y: 0 } };

/** Shared crop and positioning step for every profile photo upload. Hands back a compressed 1024 × 1024 square. */
export function ProfilePhotoEditor({ saveLabel, onSave, onCancel }: { saveLabel: string; onSave: (photo: Blob) => Promise<void>; onCancel?: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [state, setState] = useState<PhotoView>(START);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null);
  const view = useRef(state);
  view.current = state;
  const { zoom } = state;

  function apply(next: PhotoView) {
    const clamped = img ? clampPhotoView(img.width, img.height, VIEW, next) : next;
    view.current = clamped;
    setState(clamped);
  }
  // Zoom around a point (relative to the circle's center) so it stays under the finger or cursor.
  function zoomAt(next: number, p = { x: 0, y: 0 }) {
    const { zoom: z, offset: o } = view.current;
    const nz = Math.min(PROFILE_PHOTO.maxZoom, Math.max(1, next)), k = nz / z;
    apply({ zoom: nz, offset: { x: p.x - (p.x - o.x) * k, y: p.y - (p.y - o.y) * k } });
  }
  function local(e: { clientX: number; clientY: number }) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect(), s = VIEW / r.width;
    return { x: (e.clientX - r.left - r.width / 2) * s, y: (e.clientY - r.top - r.height / 2) * s };
  }
  function pinchState() {
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return null;
    return { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  }
  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    gesture.current = pinchState();
  }
  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const prev = pointers.current.get(e.pointerId); if (!prev) return;
    const cur = local(e);
    pointers.current.set(e.pointerId, cur);
    const g = pinchState(), last = gesture.current;
    const { zoom: z, offset: o } = view.current;
    if (g && last) {
      const nz = Math.min(PROFILE_PHOTO.maxZoom, Math.max(1, z * (g.dist / (last.dist || 1)))), k = nz / z;
      apply({ zoom: nz, offset: { x: g.mid.x - (last.mid.x - o.x) * k, y: g.mid.y - (last.mid.y - o.y) * k } });
      gesture.current = g;
    } else apply({ zoom: z, offset: { x: o.x + cur.x - prev.x, y: o.y + cur.y - prev.y } });
  }
  function onUp(e: React.PointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(e.pointerId);
    gesture.current = pinchState();
  }
  const zoomAtRef = useRef(zoomAt); zoomAtRef.current = zoomAt;
  const localRef = useRef(local); localRef.current = local;
  useEffect(() => {
    const el = canvasRef.current; if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      zoomAtRef.current(view.current.zoom * Math.exp(-dy * 0.0015), localRef.current(e));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [img]);

  // The saved file is drawn with the same math as the preview.
  function draw(target: HTMLCanvasElement, size: number) {
    const ctx = target.getContext("2d"); if (!ctx || !img) return;
    target.width = size; target.height = size;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, size, size);
    const rect = photoDrawRect(img.width, img.height, size, VIEW, view.current);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, rect.x, rect.y, rect.w, rect.h);
  }
  useEffect(() => { if (canvasRef.current) draw(canvasRef.current, 560); });

  function pick(file?: File) {
    if (!file) return;
    const problem = photoFileProblem(file);
    if (problem) { toast.error(problem); return; }
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      const tooSmall = photoSizeProblem(el.naturalWidth, el.naturalHeight);
      if (tooSmall) { toast.error(tooSmall); URL.revokeObjectURL(url); return; }
      setImg(el); view.current = START; setState(START);
    };
    el.onerror = () => { URL.revokeObjectURL(url); toast.error("That picture couldn't be opened."); };
    el.src = url;
  }

  async function save() {
    if (!img || saving) return;
    setSaving(true);
    try {
      const out = document.createElement("canvas");
      draw(out, PROFILE_PHOTO.output);
      await onSave(await encodeProfilePhoto(out));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed. Please try again.");
    } finally { setSaving(false); }
  }

  const fileInput = <input type="file" aria-label="Profile picture file" accept={PROFILE_PHOTO.accept} className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />;
  return (
    <div className="flex w-full flex-col items-center text-center">
      <div className="w-[280px] max-w-full">
        {img ? (
          <canvas ref={canvasRef} className="aspect-square w-full cursor-grab touch-none select-none rounded-full border-2 border-primary/70 active:cursor-grabbing"
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            aria-label="Drag to reposition your picture, pinch or scroll to zoom" />
        ) : (
          <label className="flex aspect-square w-full cursor-pointer flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/50 bg-secondary px-6 text-sm text-muted-foreground hover:border-primary">
            Tap to choose or take a photo
            {fileInput}
          </label>
        )}
      </div>

      {img && (
        <div className="mt-4 w-full max-w-[280px]">
          <p className="mb-2 text-xs text-primary">Press and drag the photo to move it · pinch or scroll to zoom</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="icon" onClick={() => zoomAt(zoom - 0.25)} aria-label="Zoom out" className="h-9 w-9 shrink-0 rounded-full text-lg">−</Button>
            <Slider className="flex-1" min={1} max={PROFILE_PHOTO.maxZoom} step={0.01} value={[zoom]} onValueChange={(v) => zoomAt(v[0] ?? 1)} aria-label="Zoom" />
            <Button type="button" variant="outline" size="icon" onClick={() => zoomAt(zoom + 0.25)} aria-label="Zoom in" className="h-9 w-9 shrink-0 rounded-full text-lg">+</Button>
          </div>
          <div className="mt-3 flex justify-center gap-4 text-xs">
            <button type="button" onClick={() => apply(START)} className="text-muted-foreground underline">Reset position</button>
            <button type="button" onClick={() => { setImg(null); apply(START); onCancel?.(); }} className="text-muted-foreground underline">Cancel</button>
          </div>
          <div className="mt-5 flex gap-2">
            <label className="flex-1 cursor-pointer rounded-full border border-border px-4 py-2.5 text-sm text-foreground hover:border-primary">
              Change
              {fileInput}
            </label>
            <Button type="button" disabled={saving} onClick={() => void save()} className="h-auto flex-1 rounded-full px-4 py-2.5 text-sm font-bold">
              {saving ? "Saving…" : saveLabel}
            </Button>
          </div>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">{PROFILE_PHOTO.summary}</p>
    </div>
  );
}
