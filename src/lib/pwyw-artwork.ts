type ArtworkTrack = { id: string; cover_url: string | null };

/** Reuse catalog references, never a signed preview URL or a duplicate upload. */
export function selectedArtwork(trackIds: string[], catalog: ArtworkTrack[]) {
  return [...new Set(trackIds.flatMap((id) => {
    const cover = catalog.find((track) => track.id === id)?.cover_url;
    return cover ? [cover] : [];
  }))];
}

export function resolveProductArtwork(value: string | null, covers: string[]): string | null {
  return value || covers[0] || null;
}

export function artworkAfterSelection(value: string | null, previous: string[], next: string[]): string | null {
  // Only clear an explicit catalog cover when its song is deselected; retain custom uploads.
  return value && previous.includes(value) && !next.includes(value) ? null : value;
}