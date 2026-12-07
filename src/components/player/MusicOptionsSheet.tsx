import { Link } from "@tanstack/react-router";
import { CheckCircle2, Info, PlusCircle, Share2, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import type { PlayerTrack } from "@/lib/player-context";
import { SignedImg } from "@/components/ui/signed-img";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";

/** Bottom sheet of music options. Every row is wired to an existing, working action. */
export function MusicOptionsSheet({ track, open, onOpenChange, liked, saving, onLike, onShare, onCredits, onNavigate }: {
  track: PlayerTrack; open: boolean; onOpenChange: (open: boolean) => void; liked: boolean; saving: boolean;
  onLike: () => void; onShare: () => void; onCredits: () => void; onNavigate: () => void;
}) {
  const close = () => onOpenChange(false);
  const row = "flex min-h-12 w-full items-center gap-4 rounded-lg px-3 py-3 text-left text-base text-foreground hover:bg-secondary disabled:opacity-50 [&_svg]:size-6 [&_svg]:text-brand-silver";
  const Item = ({ icon, label, onClick, disabled }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean }) => (
    <button type="button" className={row} disabled={disabled} onClick={() => { close(); onClick(); }}>{icon}<span>{label}</span></button>
  );
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="z-[80] mx-auto max-w-lg border-border bg-background/95 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        <div className="flex items-center gap-3 border-b border-border px-5 pb-4 pt-2">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-secondary">
            {track.coverUrl && <SignedImg displayWidth={160} src={track.coverUrl} alt="" data-crop="cover" className="tv-square-artwork h-full w-full object-cover object-center" />}
          </div>
          <div className="min-w-0">
            <DrawerTitle className="truncate text-base font-semibold">{track.title}</DrawerTitle>
            <DrawerDescription className="truncate text-sm text-brand-silver">{track.artist}</DrawerDescription>
          </div>
        </div>
        <nav aria-label="Music options" className="px-2 pt-2">
          <Item icon={<Share2 />} label="Share music" onClick={onShare} />
          <Item icon={liked ? <CheckCircle2 className="!text-primary" /> : <PlusCircle />} label={liked ? "Remove from your library" : "Add to your library"} onClick={onLike} disabled={saving} />
          {track.artistId && (
            <Link to="/artist/$id" params={{ id: track.artistId }} className={row} onClick={() => { close(); onNavigate(); }}><UserRound /><span>Go to artist</span></Link>
          )}
          <Item icon={<Info />} label="View credits" onClick={onCredits} />
        </nav>
      </DrawerContent>
    </Drawer>
  );
}
