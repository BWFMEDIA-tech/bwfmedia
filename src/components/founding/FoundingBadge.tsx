import { useState, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getFounding100 } from "@/lib/founding-100.functions";
import { FOUNDING_TYPE_LABEL, foundingTooltip, formatFoundingNumber, type FoundingList, type FoundingMemberType } from "@/lib/founding-100";
import artist from "@/assets/founding-100-badge.webp.asset.json";
import artistSmall from "@/assets/founding-100-badge-small.webp.asset.json";
import listener from "@/assets/founding-100-badge-listener.webp.asset.json";
import listenerSmall from "@/assets/founding-100-badge-listener-small.webp.asset.json";
import dj from "@/assets/founding-100-badge-dj.webp.asset.json";
import djSmall from "@/assets/founding-100-badge-dj-small.webp.asset.json";
import host from "@/assets/founding-100-badge-host.webp.asset.json";
import hostSmall from "@/assets/founding-100-badge-host-small.webp.asset.json";
import label from "@/assets/founding-100-badge-label.webp.asset.json";
import labelSmall from "@/assets/founding-100-badge-label-small.webp.asset.json";

/** The owner's supplied shield for each member type, with the number area left blank for the member's own number. */
const CRESTS: Record<FoundingMemberType, { full: string; small: string }> = {
  artist: { full: artist.url, small: artistSmall.url },
  listener: { full: listener.url, small: listenerSmall.url },
  dj: { full: dj.url, small: djSmall.url },
  host: { full: host.url, small: hostSmall.url },
  label: { full: label.url, small: labelSmall.url },
};

const EMPTY: FoundingList = { members: [], retired: [] };

/** One shared read of the public list for every badge on the page. */
export function useFounding100() {
  const query = useQuery({ queryKey: ["founding-100"], queryFn: () => getFounding100(), staleTime: 5 * 60_000 });
  return { list: query.data ?? EMPTY, isPending: query.isPending, isError: query.isError };
}

const SIZES = { xs: 16, sm: 20, md: 26, lg: 34, xl: 52 } as const;

/** Small badge beside a member's name. Renders nothing unless that account is an approved member. */
export function FoundingBadge({ userId, size = "sm", className }: { userId: string | null | undefined; size?: keyof typeof SIZES; className?: string }) {
  const { list } = useFounding100();
  const [open, setOpen] = useState(false);
  const member = userId ? list.members.find((m) => m.artistId === userId) : undefined;
  if (!member) return null;
  const px = SIZES[size];
  const stop = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          type="button"
          aria-label={`Founding 100 ${FOUNDING_TYPE_LABEL[member.memberType]} ${formatFoundingNumber(member.number)}`}
          title={foundingTooltip(member.memberType)}
          className={cn("founding-badge inline-flex shrink-0 rounded-full p-0 align-middle hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
          style={{ width: px, height: px }}
          onClick={(e) => { stop(e); setOpen(true); }}
        >
          <img src={CRESTS[member.memberType].small} alt="" width={px} height={px} loading="lazy" draggable={false} className="h-full w-full object-contain" />
        </Button>
      </DialogTrigger>
      <FoundingBadgeView number={member.number} memberType={member.memberType} />
    </Dialog>
  );
}

/** Shared inspection view; the crest here stays non-interactive to avoid nested dialogs. */
function FoundingBadgeView({ number, memberType }: { number?: number | null; memberType: FoundingMemberType }) {
  return (
    <DialogContent className="tunevio-always-dark w-[calc(100%-2rem)] max-w-xl max-h-[90dvh] overflow-y-auto rounded-lg border-brand-cyan/40 bg-background px-6 pb-6 pt-12 text-center motion-reduce:animate-none" onClick={(e) => e.stopPropagation()}>
      <DialogTitle className="text-brand-cyan">Founding 100 {FOUNDING_TYPE_LABEL[memberType]}{number ? ` · ${formatFoundingNumber(number)}` : ""}</DialogTitle>
      <FoundingCrest number={number ?? null} memberType={memberType} className="mx-auto w-full max-w-[min(28rem,55dvh)]" />
      <DialogDescription>{foundingTooltip(memberType)}</DialogDescription>
    </DialogContent>
  );
}

/** The full crest for a member type. With a number it shows that member's own membership number on the artwork. */
export function FoundingCrest({ number, memberType = "artist", className, expandable = false }: { number?: number | null; memberType?: FoundingMemberType | null; className?: string; expandable?: boolean }) {
  const type = memberType ?? "artist";
  const crest = (
    <span className={cn("founding-crest", className)} data-type={type} role="img" aria-label={number ? `Founding 100 ${FOUNDING_TYPE_LABEL[type]} badge ${formatFoundingNumber(number)}` : `Founding 100 ${FOUNDING_TYPE_LABEL[type]} badge`}>
      <img src={CRESTS[type].full} alt="" width={640} height={640} draggable={false} />
      <span className="founding-crest-number" aria-hidden>{number ? formatFoundingNumber(number) : "•••/100"}</span>
    </span>
  );
  if (!expandable) return crest;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="block h-auto w-full whitespace-normal p-0 hover:bg-transparent" aria-label={`Expand Founding 100 ${FOUNDING_TYPE_LABEL[type]} badge`}>
          {crest}
        </Button>
      </DialogTrigger>
      <FoundingBadgeView number={number ?? null} memberType={type} />
    </Dialog>
  );
}
