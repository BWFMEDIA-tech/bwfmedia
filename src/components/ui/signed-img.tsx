import * as React from "react";
import { imageIdentity, useSignedAvatarUrl } from "@/lib/useSignedAvatar";

/**
 * Drop-in replacement for `<img>` that transparently signs private
 * `/storage/v1/object/public/avatars/...` URLs. Non-avatar URLs pass through.
 */
export interface SignedImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  /** Largest CSS width this image is shown at; a resized copy is served. 0 = original. */
  displayWidth?: number;
}

const DPR = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 2;

export const SignedImg = React.forwardRef<HTMLImageElement, SignedImgProps>(
  ({ src, onError, displayWidth = 240, loading = "lazy", decoding = "async", style, ...props }, ref) => {
  const resolved = useSignedAvatarUrl(
    typeof src === "string" ? src : undefined,
    displayWidth > 0 ? displayWidth * DPR : 0,
  );
  // A converted copy belongs to one link only; it is never reused for the next picture.
  const [conversion, setConversion] = React.useState<{ from: string; url: string } | null>(null);
  const converted = conversion && conversion.from === resolved ? conversion.url : null;
  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    // Most browsers (non-Safari) can't display iPhone HEIC photos; convert them on the fly.
    if (!converted && resolved && isHeic(resolved)) {
      convertHeic(resolved)
        .then((url) => setConversion({ from: resolved, url }))
        .catch(() => onError?.(e));
      return;
    }
    onError?.(e);
  };
  return (
    <img
      // A new picture gets a fresh element, so the previous one never lingers while it loads.
      key={typeof src === "string" ? imageIdentity(src) : undefined}
      ref={ref}
      src={typeof src === "string" ? (converted ?? resolved) : src}
      onError={handleError}
      loading={loading}
      decoding={decoding}
      // Round avatars keep faces in frame; artwork shows the whole image, letterboxed on black.
      style={style}
      {...props}
      // Never flash the alt text on a black square while the link is being prepared.
      alt={typeof src === "string" && !(converted ?? resolved) ? "" : props.alt}
    />
  );
});

const heicCache = new Map<string, Promise<string>>();
function isHeic(url: string) {
  return /\.hei[cf](\?|$)/i.test(url);
}
function convertHeic(url: string): Promise<string> {
  const key = url.split("?")[0];
  let p = heicCache.get(key);
  if (!p) {
    p = (async () => {
      const blob = await (await fetch(url)).blob();
      const { heicTo } = await import("heic-to");
      const out = await heicTo({ blob, type: "image/jpeg", quality: 0.85 });
      return URL.createObjectURL(out);
    })();
    p.catch(() => heicCache.delete(key));
    heicCache.set(key, p);
  }
  return p;
}
SignedImg.displayName = "SignedImg";

type SignedBackgroundProps = React.HTMLAttributes<HTMLDivElement> & {
  src?: string | null;
  fallbackBackground?: string;
};

export const SignedBackground = React.forwardRef<HTMLDivElement, SignedBackgroundProps>(
  ({ src, fallbackBackground, style, ...props }, ref) => {
    const resolved = useSignedAvatarUrl(src ?? undefined, 1280);
    return (
      <div
        ref={ref}
        style={{
          backgroundPosition: "center",
          backgroundSize: "contain",
          backgroundRepeat: "no-repeat",
          backgroundColor: "#000",
          ...style,
          backgroundImage: resolved ? `url(${resolved})` : fallbackBackground,
        }}
        {...props}
      />
    );
  },
);
SignedBackground.displayName = "SignedBackground";