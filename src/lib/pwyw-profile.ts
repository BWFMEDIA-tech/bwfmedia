/** Release type suggested when an artist selects songs on their profile. */
export function pwywTypeForCount(count: number): "single" | "ep" | "album" {
  if (count <= 1) return "single";
  if (count <= 6) return "ep";
  return "album";
}

/** Find a published single for the track, otherwise any release containing it. */
export function pwywProductForTrack<T extends { product_type: string; tracks: { id: string }[] }>(products: T[], trackId: string): T | undefined {
  const containing = products.filter((p) => p.tracks.some((t) => t.id === trackId));
  return containing.find((p) => p.product_type === "single") ?? containing[0];
}
