import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/artist-store")({
  head: () => ({ meta: [{ title: "Artist Store — Tunevio" }, { name: "description", content: "Tunevio artist store. Music, artists and account information." }, { property: "og:title", content: "Artist Store — Tunevio" }, { property: "og:description", content: "Tunevio artist store. Music, artists and account information." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => <Outlet />,
});
