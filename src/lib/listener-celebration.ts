/** Presentation only: never activates a subscription or changes entitlements. */
export function isActiveListenerConfirmation(plan: string, status: string): boolean {
  return ["listener_premium", "listener_fan_premium", "listener_student"].includes(plan)
    && (status === "active" || status === "trialing");
}

export function claimCelebration(storage: Pick<Storage, "getItem" | "setItem">, key: string): boolean {
  try {
    const identity = `tunevio:celebration:${key}`;
    if (storage.getItem(identity)) return false;
    storage.setItem(identity, "1");
    return true;
  } catch { return false; }
}

/** Lives outside the route so free listening can navigate immediately. */
export function celebrateListener(key: string, intensity: "subtle" | "paid" = "subtle") {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    if (!claimCelebration(window.sessionStorage, key)) return;
  } catch { return; }
  const layer = document.createElement("div");
  layer.className = `listener-confetti listener-confetti--${intensity}`;
  layer.setAttribute("aria-hidden", "true");
  const count = intensity === "paid" ? 64 : 24;
  for (let index = 0; index < count; index++) {
    const particle = document.createElement("i");
    particle.className = `listener-confetti-piece listener-confetti-color-${index % 4}`;
    particle.style.left = `${(index * 37) % 100}%`;
    layer.appendChild(particle);
    particle.animate([
      { transform: `translate3d(0, -20px, 0) rotate(${index * 19}deg)`, opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { opacity: 1, offset: 0.65 },
      { transform: `translate3d(${(index % 2 ? 1 : -1) * (40 + index % 100)}px, ${window.innerHeight + 30}px, 0) rotate(${index * 19 + 540}deg)`, opacity: 0 },
    ], { duration: 2400, delay: (index % 6) * 70, easing: "cubic-bezier(.2,.6,.4,1)", fill: "both" });
  }
  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 2900);
}