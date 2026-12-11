import { createFileRoute } from "@tanstack/react-router";
import { LifeBuoy } from "lucide-react";
import { SectionPage, EmptyState } from "@/components/admin/SectionPage";

export const Route = createFileRoute("/admin/tickets")({
  head: () => ({ meta: [{ title: "Support Tickets — Admin" }, { name: "robots", content: "noindex" },
{ name: "description", content: "Tunevio admin tickets. Authorized administration and account management." },
{ property: "og:title", content: "Support Tickets — Admin" },
{ property: "og:description", content: "Tunevio admin tickets. Authorized administration and account management." },
{ property: "og:type", content: "website" },
{ name: "twitter:card", content: "summary_large_image" }] }),
  component: TicketsAdmin,
});

function TicketsAdmin() {
  return (
    <SectionPage title="Support Tickets" subtitle="Customer support queue.">
      <EmptyState icon={LifeBuoy} title="Support tickets coming soon" hint="No ticketing table yet — wire one up to start logging support requests." />
    </SectionPage>
  );
}
