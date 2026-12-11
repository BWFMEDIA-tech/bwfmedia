import { useEffect, useRef } from "react";
import tunevioLogo from "@/assets/tunevio-icon.png.asset.json";

/**
 * Decorative 3D hero layer: chrome orbs, electric-blue sound waves, floating
 * artwork tiles and the Tunevio logo, tilted by pointer/touch. CSS transforms
 * only (no WebGL) so phones stay fast; honors reduced motion.
 */
export function Hero3DLayer({ artwork = [] }: { artwork?: string[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      el.style.setProperty("--hx", cx.toFixed(3));
      el.style.setProperty("--hy", cy.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div ref={ref} className="hero3d" aria-hidden="true">
      <div className="hero3d-scene">
        <span className="hero3d-orb hero3d-orb-a" />
        <span className="hero3d-orb hero3d-orb-b" />
        <span className="hero3d-ring" />
        {artwork.slice(0, 4).map((src, i) => (
          <img key={src + i} src={src} alt="" loading="lazy" className={`hero3d-art hero3d-art-${i}`} />
        ))}
        <img src={tunevioLogo.url} alt="" className="hero3d-logo" />
      </div>
      <div className="hero3d-waves">
        {Array.from({ length: 28 }).map((_, i) => (
          <span key={i} style={{ animationDelay: `${(i % 7) * -0.18}s` }} />
        ))}
      </div>
    </div>
  );
}
