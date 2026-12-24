import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { defaultFoundingType, foundingInviteKey, foundingRemaining, shouldInviteToFounding, FOUNDING_TOTAL } from "@/lib/founding-100";
import { FoundingCrest, useFounding100 } from "./FoundingBadge";
import { useMyFoundingApplication } from "./FoundingApply";

const INVITE_PATHS = new Set(["/home", "/artist-dashboard"]);
const BENEFITS = [
  "A permanent membership number that is never reissued",
  "The Founding 100 badge beside your name across Tunevio",
  "Your place on the Tunevio Founding 100 page",
];

/** One-time invitation for signed-in members who have not applied. Dismissing it is remembered on this device. */
export function FoundingInvite() {
  const auth = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const userId = auth.user?.id ?? null;
  const onInvitePage = INVITE_PATHS.has(pathname);
  // null = not read yet, so nothing shows before the saved choice is known.
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!userId) { setDismissed(null); return; }
    try { setDismissed(window.localStorage.getItem(foundingInviteKey(userId)) === "1"); } catch { setDismissed(true); }
  }, [userId]);

  const candidate = !!userId && onInvitePage && dismissed === false;
  const mine = useMyFoundingApplication(candidate);
  const { list, isPending, isError } = useFounding100();
  const remaining = foundingRemaining(list);
  const ready = candidate && mine.isSuccess && !isPending && !isError;
  const invite = ready && shouldInviteToFounding({ signedIn: !!userId, hasApplication: !!mine.data, remaining, dismissed: dismissed !== false });

  useEffect(() => {
    if (!invite) return;
    const timer = setTimeout(() => setOpen(true), 1500);
    return () => clearTimeout(timer);
  }, [invite]);

  const dismiss = () => {
    setOpen(false);
    setDismissed(true);
    if (userId) { try { window.localStorage.setItem(foundingInviteKey(userId), "1"); } catch { /* storage blocked */ } }
  };

  if (!open) return null;
  return (
    <Dialog open onOpenChange={(next) => { if (!next) dismiss(); }}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto text-center">
        <FoundingCrest memberType={defaultFoundingType(auth.roles)} className="mx-auto w-44 max-w-[60%]" />
        <DialogTitle className="founding-title text-2xl sm:text-3xl">Be part of music history.</DialogTitle>
        <DialogDescription className="text-sm">Become one of the first 100 members building the future of independent music.</DialogDescription>
        <ul className="space-y-1.5 text-left text-sm">
          {BENEFITS.map((b) => <li key={b} className="flex gap-2"><span aria-hidden className="text-brand-cyan">★</span><span>{b}</span></li>)}
        </ul>
        <p className="text-sm font-bold tracking-widest text-brand-cyan">{remaining} OF {FOUNDING_TOTAL} NUMBERS REMAINING</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button asChild onClick={dismiss}><Link to="/founding-100" hash="apply">Apply Now</Link></Button>
          <Button asChild variant="outline" onClick={dismiss}><Link to="/founding-100">Learn More</Link></Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
