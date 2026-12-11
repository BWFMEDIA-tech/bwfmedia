import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — Tunevio" }, { name: "robots", content: "noindex" },
{ name: "description", content: "Tunevio admin. Authorized administration and account management." },
{ property: "og:title", content: "Admin — Tunevio" },
{ property: "og:description", content: "Tunevio admin. Authorized administration and account management." },
{ property: "og:type", content: "website" },
{ name: "twitter:card", content: "summary_large_image" }] }),
  component: AdminLayout,
});

function AdminLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Login route bypasses the shell (requires no auth to sign in).
  if (pathname === "/admin/login") return <Outlet />;
  return (
    <AdminShell>
      <Outlet />
    </AdminShell>
  );
}
