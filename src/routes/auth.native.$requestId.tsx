import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth/native/$requestId")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Return to the Tunevio app" },
    { name: "description", content: "Complete your secure Tunevio app sign-in." },
    { property: "og:title", content: "Return to the Tunevio app" },
    { property: "og:description", content: "Complete your secure Tunevio app sign-in." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: NativeReturn,
});

function NativeReturn() {
  useEffect(() => {
    // The native authentication session normally intercepts this URL before rendering.
    // An unsolicited browser visit must never relay or display credentials.
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  return <main className="mx-auto max-w-md space-y-4 px-6 py-16 text-center">
    <h1 className="text-2xl font-semibold">Return to Tunevio</h1>
    <p className="text-muted-foreground">Open the Tunevio app to continue. If sign-in did not complete, please try again.</p>
    <Button asChild><Link to="/login">Website sign-in</Link></Button>
  </main>;
}