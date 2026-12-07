import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { getRankFromXp, RANKS, type RankDef } from "@/lib/ranks";

const SIZE_MAP = {
  xs: 14,
  sm: 18,
  md: 24,
  lg: 32,
  xl: 48,
} as const;

type Size = keyof typeof SIZE_MAP;

interface BaseProps {
  size?: Size;
  className?: string;
  glow?: boolean;
  showLabel?: boolean;
}

function BadgeImage({ rank, size = "sm", className, glow = true, showLabel = false }: BaseProps & { rank: RankDef }) {
  const px = SIZE_MAP[size];
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1 align-middle", className)}
      title={rank.name}
      aria-label={`Rank: ${rank.name}`}
    >
      <img
        src={rank.image}
        alt={rank.name}
        width={px}
        height={px}
        loading="lazy"
        draggable={false}
        style={{
          width: px,
          height: px,
          filter: glow ? `drop-shadow(0 0 6px ${rank.glow})` : undefined,
        }}
      />
      {showLabel && (
        <span
          className="text-[10px] font-bold uppercase tracking-wider"
          style={{ color: rank.color }}
        >
          {rank.name}
        </span>
      )}
    </span>
  );
}

export function RankBadgeStatic({ xp, ...rest }: BaseProps & { xp: number | null | undefined }) {
  return <BadgeImage rank={getRankFromXp(xp)} {...rest} />;
}

export function RankBadgeCollection({ userId }: { userId: string }) {
  const { data: xp, isPending, isError } = useQuery({
    queryKey: ["user-xp", userId],
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_user_xp", { _user_id: userId });
      if (error) throw error;
      return data ?? 0;
    },
  });
  const current = xp == null || isError ? null : getRankFromXp(xp);

  return (
    <section aria-label="Artist badges" className="border-y border-border py-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">Badges</h2>
        {current && <span className="text-sm font-medium text-brand-cyan">{current.name}</span>}
      </div>
      {isPending && <p role="status" className="mb-4 text-sm text-muted-foreground">Loading badges…</p>}
      {isError && <p role="status" className="mb-4 text-sm text-muted-foreground">Current badge unavailable.</p>}
      <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 xl:grid-cols-7">
        {RANKS.map((rank) => {
          const active = rank.key === current?.key;
          return (
            <li key={rank.key} aria-current={active ? "true" : undefined} className="flex min-w-0 flex-col items-center text-center">
              <img src={rank.image} alt={rank.name} width={88} height={88} loading="lazy" draggable={false} className={cn("h-[88px] w-[88px] object-contain", active ? "profile-badge-current" : "grayscale opacity-30")} />
              <span className={cn("mt-3 min-h-8 text-xs font-medium leading-4", active ? "text-foreground" : "text-muted-foreground")}>{rank.name}</span>
              <span className={cn("mt-1 min-h-4 text-[10px] font-semibold uppercase", active ? "text-brand-cyan" : "invisible")}>Current</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Async badge: looks up XP via the public `get_user_xp` RPC (cached by user_id).
 * Renders nothing while loading or if no user_id is provided so it stays out of the
 * way next to display names.
 */
export function RankBadge({
  userId,
  ...rest
}: BaseProps & { userId: string | null | undefined }) {
  const { data } = useQuery({
    queryKey: ["user-xp", userId],
    enabled: !!userId,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      if (!userId) return 0;
      const { data, error } = await supabase.rpc("get_user_xp", { _user_id: userId });
      if (error) return 0;
      return (data as number | null) ?? 0;
    },
  });
  if (!userId || data == null) return null;
  return <BadgeImage rank={getRankFromXp(data)} {...rest} />;
}