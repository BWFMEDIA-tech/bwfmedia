import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/live-card/$id")({
  server: { handlers: {
    GET: async ({ request, params }) => {
      if (!z.string().uuid().safeParse(params.id).success) return new Response("Invalid artist", { status: 400 });
      if (!z.object({ v: z.string().max(200).optional() }).strict().safeParse(Object.fromEntries(new URL(request.url).searchParams)).success) return new Response("Invalid card request", { status: 400 });
      try {
        const [{ getArtistMeta }, { readLiveDirectory }, { artistLivePreview }, { renderLiveCard }] = await Promise.all([
          import("@/lib/artist-meta.functions"), import("@/lib/live-directory.server"), import("@/lib/live-card/preview"), import("@/lib/live-card/render.server"),
        ]);
        const [artist, directory] = await Promise.all([getArtistMeta({ data: { id: params.id } }), readLiveDirectory().catch(() => [])]);
        if (!artist.exists) return new Response("Artist not found", { status: 404 });
        const live = artistLivePreview(directory, artist.artistId);
        // Request origin is platform-sanitized; never trust a caller-supplied forwarding header.
        const image = await renderLiveCard({ origin: new URL(request.url).origin, name: artist.name ?? "Artist", photo: artist.photo, genre: artist.genre, title: live?.title ?? `${artist.name ?? "Artist"} on TUNEVIO`, viewers: live?.viewers ?? 0, live: !!live });
        return new Response(image, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=60, s-maxage=60", "X-Content-Type-Options": "nosniff" } });
      } catch { return new Response("Live card temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } }); }
    },
  } },
});