import { useState, type MouseEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { getFounding100 } from "@/lib/founding-100.functions";
import { FOUNDING_TYPE_LABEL, foundingTooltip, formatFoundingNumber, type FoundingList } from "@/lib/founding-100";
import crest from "@/assets/founding-100-badge.webp.asset.json";
import crestSmall from "@/assets/founding-100-badge-small.webp.asset.json";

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
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Founding 100 ${FOUNDING_TYPE_LABEL[member.memberType]} ${formatFoundingNumber(member.number)}`}
          className={cn("founding-badge inline-flex shrink-0 rounded-full align-middle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
          style={{ width: px, height: px }}
          onClick={(e) => { stop(e); setOpen((v) => !v); }}
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
        >
          <img src={crestSmall.url} alt="" width={px} height={px} loading="lazy" draggable={false} className="h-full w-full object-contain" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-64 p-3 text-center text-xs leading-relaxed" onClick={stop} onOpenAutoFocus={(e) => e.preventDefault()}>
        <p className="mb-1 font-bold tracking-widest text-brand-cyan">FOUNDING MEMBER {formatFoundingNumber(member.number)}</p>
        <p className="text-muted-foreground">{foundingTooltip(member.memberType)}</p>
      </PopoverContent>
    </Popover>
  );
}

/** The full crest. With a number it shows that member's own membership number on the artwork. */
export function FoundingCrest({ number, className }: { number?: number | null; className?: string }) {
  return (
    <span className={cn("founding-crest", className)} role="img" aria-label={number ? `Founding 100 badge ${formatFoundingNumber(number)}` : "Founding 100 badge"}>
      <img src={crest.url} alt="" width={640} height={640} draggable={false} />
      <span className="founding-crest-number" aria-hidden>{number ? formatFoundingNumber(number) : "•••/100"}</span>
    </span>
  );
}
