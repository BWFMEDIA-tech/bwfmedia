import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth-context";
import { applyFoundingArtist, getMyFoundingApplication } from "@/lib/founding-100.functions";
import { defaultFoundingType, formatFoundingNumber, foundingTypeAllowed, FOUNDING_MEMBER_TYPES, FOUNDING_TYPE_LABEL, isFoundingMemberType, type FoundingMemberType } from "@/lib/founding-100";
import { FoundingCrest } from "./FoundingBadge";

export function useMyFoundingApplication(enabled = true) {
  const auth = useAuth();
  const fetchMine = useServerFn(getMyFoundingApplication);
  return useQuery({
    queryKey: ["founding-100-mine", auth.user?.id ?? null],
    queryFn: () => fetchMine(),
    enabled: enabled && !!auth.user,
    staleTime: 60_000,
  });
}

const FORM_COPY: Record<FoundingMemberType, { name: string; genre: string; bio: string; link: string }> = {
  artist: { name: "Artist name", genre: "Music genre", bio: "Artist biography", link: "Music or profile link" },
  listener: { name: "Your name", genre: "Favorite genre", bio: "Why you want to be a founding member", link: "Profile or social link" },
  dj: { name: "DJ name", genre: "Genre you play", bio: "About your DJ work", link: "Mix or profile link" },
  host: { name: "Host name", genre: "Show style or genre", bio: "About your show", link: "Show or profile link" },
  label: { name: "Label name", genre: "Main genre", bio: "About your label", link: "Label website or profile link" },
};

/** Application form and status for the signed-in member. */
export function FoundingApply({ remaining }: { remaining: number }) {
  const auth = useAuth();
  const qc = useQueryClient();
  const mine = useMyFoundingApplication();
  const apply = useServerFn(applyFoundingArtist);
  const [form, setForm] = useState({ artistName: "", genre: "", bio: "", link: "" });
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<FoundingMemberType | null>(null);

  if (auth.loading) return <p role="status" className="text-sm text-muted-foreground">Loading…</p>;
  if (!auth.user) {
    return (
      <div className="space-y-3 text-center">
        <p className="text-sm text-muted-foreground">Sign in to your Tunevio account to apply.</p>
        <Button asChild><Link to="/login">Sign in to apply</Link></Button>
      </div>
    );
  }
  if (auth.rolesLoading || mine.isPending) return <p role="status" className="text-sm text-muted-foreground">Loading your application…</p>;
  if (mine.isError) return <p role="alert" className="text-sm text-destructive">Your application could not be loaded. Refresh to try again.</p>;

  const app = mine.data;
  if (app) {
    if (app.status === "approved" && app.membership_number) {
      return (
        <div className="flex flex-col items-center gap-3 text-center">
          <FoundingCrest number={app.membership_number} memberType={isFoundingMemberType(app.member_type) ? app.member_type : "artist"} className="w-52 max-w-full" />
          <p className="text-sm font-bold tracking-widest text-brand-cyan">APPROVED</p>
          <p className="text-lg font-semibold">You are Founding Member {formatFoundingNumber(app.membership_number)}</p>
          <p className="text-sm text-muted-foreground">Your number is permanent and your badge now shows beside your name.</p>
          <Button asChild variant="outline"><Link to="/artist/$id" params={{ id: auth.user.id }}>View my profile</Link></Button>
        </div>
      );
    }
    const copy: Record<string, [string, string]> = {
      pending: ["PENDING", "Your application is with the Tunevio team. You will get a notification when it is reviewed."],
      rejected: ["REJECTED", "Your application was not approved for the Founding 100."],
      revoked: ["NOT ACTIVE", "Your Founding 100 membership is not active right now."],
    };
    const [label, text] = copy[app.status] ?? ["PENDING", ""];
    return (
      <div className="space-y-2 text-center">
        <p className="text-sm font-bold tracking-widest text-brand-cyan">{label}</p>
        <p className="font-semibold">{app.artist_name}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
        <p className="text-xs text-muted-foreground">Applied {new Date(app.applied_at).toLocaleDateString()}</p>
      </div>
    );
  }

  if (remaining <= 0) return <p className="text-center text-sm text-muted-foreground">All 100 Founding numbers have been issued. Applications are closed.</p>;

  const types = FOUNDING_MEMBER_TYPES.filter((t) => foundingTypeAllowed(t, auth.roles));
  const memberType = picked && types.includes(picked) ? picked : defaultFoundingType(auth.roles);
  const copy = FORM_COPY[memberType];
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await apply({ data: { ...form, memberType } });
      toast.success("Application sent");
      await qc.invalidateQueries({ queryKey: ["founding-100-mine"] });
    } catch (err: any) {
      toast.error(err?.message ?? "Your application could not be sent.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4 text-left">
      <p className="text-xs text-muted-foreground">
        Applying with your Tunevio profile:{" "}
        <Link to="/artist/$id" params={{ id: auth.user.id }} className="font-semibold text-brand-cyan underline-offset-2 hover:underline">{auth.displayName}</Link>
      </p>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">I am applying as</legend>
        <div className="flex flex-wrap gap-2">
          {types.map((t) => (
            <button key={t} type="button" aria-pressed={memberType === t} onClick={() => setPicked(t)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${memberType === t ? "border-brand-cyan bg-primary/15 text-brand-cyan" : "border-border text-muted-foreground hover:text-foreground"}`}>
              {FOUNDING_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5"><Label htmlFor="f100-name">{copy.name}</Label>
        <Input id="f100-name" required maxLength={80} value={form.artistName} onChange={set("artistName")} /></div>
      <div className="space-y-1.5"><Label htmlFor="f100-genre">{copy.genre}</Label>
        <Input id="f100-genre" required maxLength={60} value={form.genre} onChange={set("genre")} /></div>
      <div className="space-y-1.5"><Label htmlFor="f100-bio">{copy.bio}</Label>
        <Textarea id="f100-bio" required rows={4} maxLength={1000} value={form.bio} onChange={set("bio")} /></div>
      <div className="space-y-1.5"><Label htmlFor="f100-link">{copy.link}</Label>
        <Input id="f100-link" required type="url" inputMode="url" maxLength={300} placeholder="https://" value={form.link} onChange={set("link")} /></div>
      <Button type="submit" disabled={busy} className="w-full">{busy ? "Sending…" : "Submit application"}</Button>
      <p className="text-center text-xs text-muted-foreground">One application per member. A Tunevio administrator reviews every application.</p>
    </form>
  );
}
