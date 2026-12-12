import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, MapPin, X, Image as ImageIcon, Music, Video as VideoIcon, CheckCircle2, Sparkles, BookText, Share2, Music2, Calendar, Plus, Pencil, Trash2, ShoppingBag } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { SignedImg } from "@/components/ui/signed-img";
import { useServerFn } from "@tanstack/react-start";
import { listMyEvents, createMyEvent, updateMyEvent, deleteMyEvent, type EventRow } from "@/lib/events.functions";
import { changedFields } from "@/lib/profile-edits";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ProfilePhotoEditor } from "@/components/profile/ProfilePhotoEditor";
import { profilePhotoPath, PROFILE_PHOTO } from "@/lib/profile-photo";
import defaultAvatar from "@/assets/default-artist-avatar.png.asset.json";

export const Route = createFileRoute("/settings/profile")({
  head: () => ({ meta: [
    { title: "Profile Settings | Tunevio" },
    { name: "description", content: "Manage your Tunevio profile, photos, social links and upcoming events." },
    { property: "og:title", content: "Profile Settings | Tunevio" },
    { property: "og:description", content: "Manage your Tunevio profile, photos, social links and upcoming events." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ProfileSettingsPage,
});

const SOCIAL_PROVIDERS = [
  { key: "twitch", label: "Twitch", color: "bg-primary text-primary-foreground" },
  { key: "kick", label: "Kick", color: "bg-accent text-accent-foreground" },
  { key: "instagram", label: "Instagram", color: "bg-gradient-to-br from-primary to-accent" },
  { key: "tiktok", label: "TikTok", color: "bg-black border border-white/20" },
  { key: "youtube", label: "YouTube", color: "bg-accent" },
  { key: "x", label: "X (Twitter)", color: "bg-black border border-white/20" },
  { key: "facebook", label: "Facebook", color: "bg-accent" },
];

const GENRE_OPTIONS = ["Hip-Hop / R&B", "R&B", "Hip-Hop", "Pop", "Trap", "Soul", "Afrobeats", "EDM", "Rock", "Country", "Jazz", "Reggae", "Latin", "Gospel", "Lo-Fi"];

interface SocialLink { id?: string; provider: string; handle: string; url: string; enabled: boolean; }
type ProfileDraft = { display_name: string; stage_name: string; genre: string; avatar_url: string; bio: string; banner_url: string; username: string; genres: string[]; brand_name: string; brand_avatar_url: string };

function ProfileSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const baseline = useRef<ProfileDraft | null>(null);
  const locationBaseline = useRef("");
  const socialBaseline = useRef<SocialLink[]>([]);

  const [displayName, setDisplayName] = useState("");
  const [stageName, setStageName] = useState("");
  const [genre, setGenre] = useState("");
  const [username, setUsername] = useState("");
  const [location, setLocation] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [memberSince, setMemberSince] = useState<string>("");
  const [socials, setSocials] = useState<SocialLink[]>([]);
  const [brandName, setBrandName] = useState("");
  const [brandAvatarUrl, setBrandAvatarUrl] = useState("");
  const [showTips, setShowTips] = useState(false);

  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const croppedAvatar = useRef<Blob | null>(null);
  const [photoEditor, setPhotoEditor] = useState(false);
  const bannerInput = useRef<HTMLInputElement>(null);

  const [genreOpen, setGenreOpen] = useState(false);
  const [stats, setStats] = useState({ followers: 0, monthly: 0, streams: 0 });

  // Events state
  const listEventsFn = useServerFn(listMyEvents);
  const createEventFn = useServerFn(createMyEvent);
  const updateEventFn = useServerFn(updateMyEvent);
  const deleteEventFn = useServerFn(deleteMyEvent);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [editingEvent, setEditingEvent] = useState<Partial<EventRow> | null>(null);
  const [savingEvent, setSavingEvent] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    listEventsFn().then((rows) => { if (!cancelled) setEvents(rows); }).catch(() => {});
    return () => { cancelled = true; };
  }, [user, listEventsFn]);

  function newEvent() {
    setEditingEvent({ title: "", location: "", starts_at: "", event_type: "event", status: "scheduled", link_url: "", description: "" });
  }
  async function saveEvent() {
    if (!editingEvent?.title?.trim() || !editingEvent.starts_at) { toast.error("Title and date required"); return; }
    setSavingEvent(true);
    try {
      const payload = {
        title: editingEvent.title,
        starts_at: new Date(editingEvent.starts_at).toISOString(),
        location: editingEvent.location || null,
        event_type: editingEvent.event_type || "event",
        status: editingEvent.status || "scheduled",
        link_url: editingEvent.link_url || null,
        description: editingEvent.description || null,
      };
      if (editingEvent.id) {
        const updated = await updateEventFn({ data: { id: editingEvent.id, ...payload } });
        setEvents((cur) => cur.map((e) => e.id === updated.id ? updated : e));
        toast.success("Event updated");
      } else {
        const created = await createEventFn({ data: payload });
        setEvents((cur) => [...cur, created].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
        toast.success("Event added");
      }
      setEditingEvent(null);
    } catch (e: any) {
      toast.error(e?.message || "Failed to save event");
    } finally {
      setSavingEvent(false);
    }
  }
  async function removeEvent(id: string) {
    if (!confirm("Delete this event?")) return;
    try {
      await deleteEventFn({ data: { id } });
      setEvents((cur) => cur.filter((e) => e.id !== id));
      toast.success("Event deleted");
    } catch (e: any) {
      toast.error(e?.message || "Failed to delete");
    }
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const uid = user.id;
      const [profileRes, accountRes, socialRes, msgRes] = await Promise.all([
        supabase.from("profiles").select("display_name, stage_name, genre, avatar_url, bio, banner_url, username, genres, member_since, brand_name, brand_avatar_url, show_tips").eq("id", uid).maybeSingle(),
        supabase.from("user_accounts").select("location").eq("user_id", uid).maybeSingle(),
        supabase.from("user_social_links").select("id, provider, handle, url, enabled").eq("user_id", uid),
        supabase.from("stream_messages").select("id", { count: "exact", head: true }).eq("user_id", uid),
      ]);
      if (cancelled) return;
      const p = profileRes.data;
      if (profileRes.error || !p || accountRes.error || socialRes.error) {
        setLoadError(true); setLoading(false); return;
      }
      const acct = accountRes.data;
      const ls = socialRes.data;
      baseline.current = {
        display_name: p.display_name ?? "", stage_name: p.stage_name ?? "", genre: p.genre ?? "",
        avatar_url: p.avatar_url ?? "", bio: p.bio ?? "", banner_url: p.banner_url ?? "",
        username: p.username ?? "", genres: p.genres ?? [], brand_name: p.brand_name ?? "", brand_avatar_url: p.brand_avatar_url ?? "",
      };
      setDisplayName(p.display_name ?? "");
      setStageName(p.stage_name ?? "");
      setGenre(p.genre ?? "");
      setAvatarUrl(p?.avatar_url ?? "");
      setBio(p?.bio ?? "");
      setBannerUrl((p as any)?.banner_url ?? "");
      setUsername((p as any)?.username ?? "");
      setLocation((acct as any)?.location ?? "");
      locationBaseline.current = acct?.location ?? "";
      setGenres(((p as any)?.genres ?? []) as string[]);
      setMemberSince((p as any)?.member_since ?? "");
      setBrandName((p as any)?.brand_name ?? "");
      setBrandAvatarUrl((p as any)?.brand_avatar_url ?? "");
      setShowTips(!!(p as any)?.show_tips);
      const existing = (ls ?? []) as SocialLink[];
      const filled = SOCIAL_PROVIDERS.map((sp) => existing.find((e) => e.provider === sp.key) ?? { provider: sp.key, handle: "", url: "", enabled: false });
      setSocials(filled);
      socialBaseline.current = filled.map((s) => ({ ...s }));
      setStats({ followers: msgRes.count ?? 0, monthly: Math.floor((msgRes.count ?? 0) * 4.2), streams: (msgRes.count ?? 0) * 190 });
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);


  async function uploadImage(file: File, kind: "banner"): Promise<string | null> {
    if (!user) return null;
    const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
    const path = `${user.id}/${kind}-${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
    if (error) { toast.error(error.message); return null; }
    return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl + `?v=${Date.now()}`;
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>, kind: "banner") {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Image must be under 5MB"); return; }
    const url = URL.createObjectURL(file);
    setBannerPreview(url);
  }

  function toggleGenre(g: string) {
    setGenres((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));
  }

  async function save() {
    if (!user || !baseline.current || saving) return;
    setSaving(true);
    try {
    let finalAvatar = avatarUrl; let finalBanner = bannerUrl;
    if (avatarPreview && croppedAvatar.current) {
      // Already cropped to the shared square standard in the editor.
      const photo = croppedAvatar.current;
      const path = profilePhotoPath(user.id, photo);
      const { error } = await supabase.storage.from("avatars").upload(path, photo, { contentType: photo.type });
      if (error) { toast.error(error.message); return; }
      const up = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl + `?v=${Date.now()}`;
      croppedAvatar.current = null;
      finalAvatar = up; setAvatarUrl(up); setAvatarPreview(null);
    }
    if (bannerPreview && bannerInput.current?.files?.[0]) {
      const up = await uploadImage(bannerInput.current.files[0], "banner");
      if (!up) return;
      finalBanner = up; setBannerUrl(up); setBannerPreview(null);
    }
    const draft: ProfileDraft = {
      display_name: displayName, stage_name: stageName, genre,
      avatar_url: finalAvatar, bio, banner_url: finalBanner, username,
      genres,
      brand_name: brandName, brand_avatar_url: brandAvatarUrl,
    };
    const diff = changedFields(baseline.current, draft);
    if (Object.keys(diff).length) {
      const patch: Partial<{ [K in keyof ProfileDraft]: ProfileDraft[K] | null }> = {
        ...diff,
        ...Object.fromEntries(Object.entries(diff).filter(([, value]) => typeof value === "string").map(([key, value]) => [key, String(value).trim() || null])),
      };
      const { data: saved, error } = await supabase.from("profiles").update(patch).eq("id", user.id).select("id").single();
      if (error || !saved) throw error ?? new Error("Couldn't save your profile");
      baseline.current = { ...draft };
    }
    if (location !== locationBaseline.current) {
      const { error } = await supabase.from("user_accounts").upsert({ user_id: user.id, location: location.trim() || null }, { onConflict: "user_id" });
      if (error) throw error;
      locationBaseline.current = location;
    }
    for (const s of socials) {
      const original = socialBaseline.current.find((v) => v.provider === s.provider);
      const values = { handle: s.handle, url: s.url, enabled: s.enabled };
      const diff = changedFields(original ? { handle: original.handle, url: original.url, enabled: original.enabled } : { handle: "", url: "", enabled: false }, values);
      if (!Object.keys(diff).length) continue;
      if (s.id) {
        const { error } = await supabase.from("user_social_links").update(diff).eq("id", s.id).eq("user_id", user.id);
        if (error) throw error;
      } else if (s.url || s.handle) {
        const { data: inserted, error } = await supabase.from("user_social_links").insert({ user_id: user.id, provider: s.provider, ...values }).select("id").single();
        if (error || !inserted) throw error ?? new Error("Couldn't save your link");
        s.id = inserted.id;
        setSocials((cur) => cur.map((v) => v.provider === s.provider ? { ...v, id: inserted.id } : v));
      }
      socialBaseline.current = socialBaseline.current.filter((v) => v.provider !== s.provider).concat({ ...s });
    }
    window.dispatchEvent(new Event("tunevio:profile-updated"));
    toast.success("Profile saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save your changes. Please try again.");
    } finally { setSaving(false); }
  }

  if (loadError) return <div role="alert" className="py-12 text-center text-muted-foreground">Couldn't load your saved profile. <Button variant="outline" onClick={() => window.location.reload()}>Try again</Button></div>;
  if (loading) {
    return <div className="grid h-96 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-foreground/60" /></div>;
  }

  return (
    <div className="swara-profile-settings grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Profile Settings</h1>
        </div>

        <Section>
          <Field title="Profile Photo" hint="This is your profile image">
            <div className="flex flex-wrap items-center gap-4">
              <div className="relative h-20 w-20">
                <div className="h-full w-full cursor-pointer overflow-hidden rounded-full border border-white/10 bg-gradient-to-br from-primary/30 to-accent/30" onClick={() => setPhotoEditor(true)}>
                  {(avatarPreview || avatarUrl) ? <SignedImg src={avatarPreview || avatarUrl} alt="" className="h-full w-full object-cover" /> : <img src={defaultAvatar.url} alt="" className="h-full w-full object-cover" />}
                </div>
                <button type="button" aria-label="Change profile photo" onClick={() => setPhotoEditor(true)} className="absolute -top-1 -right-1 grid h-7 w-7 place-items-center rounded-full border border-background bg-accent text-foreground shadow-blood"><Camera className="h-3.5 w-3.5" /></button>
              </div>
              <div className="text-xs text-foreground/40">{PROFILE_PHOTO.summary}</div>
              <Dialog open={photoEditor} onOpenChange={setPhotoEditor}>
                <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Profile photo</DialogTitle>
                    <DialogDescription>Choose a picture, then position it inside the circle.</DialogDescription>
                  </DialogHeader>
                  <ProfilePhotoEditor
                    saveLabel="Use this photo"
                    onCancel={() => setPhotoEditor(false)}
                    onSave={async (photo) => {
                      croppedAvatar.current = photo;
                      setAvatarPreview((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(photo); });
                      setPhotoEditor(false);
                    }}
                  />
                </DialogContent>
              </Dialog>
            </div>
          </Field>

          <Field title="Banner Image" hint="This image appears at the top of your profile">
            <div className="relative aspect-[24/6] w-full overflow-hidden rounded-xl border border-white/10 bg-white/5">
              {(bannerPreview || bannerUrl) ? <img src={bannerPreview || bannerUrl} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-foreground/30"><ImageIcon className="h-6 w-6" /></div>}
              <button onClick={() => bannerInput.current?.click()} className="absolute top-3 right-3 grid h-8 w-8 place-items-center rounded-md bg-black/60 text-foreground hover:bg-black/80"><Camera className="h-4 w-4" /></button>
            </div>
            <span className="ml-3 text-xs text-foreground/40">Recommended 2400×600px. Max 5MB.</span>
            <input ref={bannerInput} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e, "banner")} />
          </Field>
        </Section>

        <Section title="Basic Information">
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Artist Name" value={displayName} onChange={setDisplayName} maxLength={80} />
            <Input label="Stage Name" value={stageName} onChange={setStageName} maxLength={80} />
            <Input label="Primary Genre" value={genre} onChange={setGenre} maxLength={80} />
            <Input label="Username" value={username} onChange={(v) => setUsername(v.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase())} maxLength={30} prefix="@" />
            <div className="md:col-span-2">
              <Input label="Location" value={location} onChange={setLocation} maxLength={100} icon={<MapPin className="h-4 w-4 text-foreground/40" />} />
            </div>
            <div className="relative">
              <label className="mb-1.5 block text-[10px] uppercase tracking-[0.25em] text-foreground/50">Genres</label>
              <button onClick={() => setGenreOpen((o) => !o)} className="flex w-full flex-wrap items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-sm hover:bg-white/10 min-h-[42px]">
                {genres.length === 0 && <span className="text-foreground/40">Select genres…</span>}
                {genres.map((g) => (
                  <span key={g} className="inline-flex items-center gap-1 rounded-md bg-accent/20 px-2 py-0.5 text-xs text-primary">{g}<X className="h-3 w-3 cursor-pointer" onClick={(e) => { e.stopPropagation(); toggleGenre(g); }} /></span>
                ))}
              </button>
              {genreOpen && (
                <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-white/10 bg-background p-2 shadow-2xl">
                  {GENRE_OPTIONS.map((g) => (
                    <button key={g} onClick={() => toggleGenre(g)} className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-sm hover:bg-white/5 ${genres.includes(g) ? "text-primary" : "text-foreground/80"}`}>
                      {g}{genres.includes(g) && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <Input label="Member Since" value={memberSince ? new Date(memberSince).toLocaleString("en-US", { month: "long", year: "numeric" }) : "—"} onChange={() => {}} disabled />
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-[10px] uppercase tracking-[0.25em] text-foreground/50">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value.slice(0, 500))} rows={4} placeholder="Tell people who you are…" className="w-full resize-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm focus:border-primary/40 focus:outline-none" />
              <div className="mt-1 text-right text-xs text-foreground/40">{bio.length}/500</div>
            </div>
          </div>
        </Section>

        <Section title="Brand / Network Identity" icon={<Sparkles className="h-4 w-4 text-primary" />}>
          <p className="mb-3 text-xs text-foreground/50">
            If you broadcast on behalf of a network, brand, or organization, set the name here.
            When set, this name and logo replace your personal name everywhere on stage —
            stage roster, video tiles, audio tiles, chat header, and audience view. Your personal
            name is only used inside account settings.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Brand / Network Name" value={brandName} onChange={setBrandName} maxLength={80} />
            <Input label="Brand Logo URL" value={brandAvatarUrl} onChange={setBrandAvatarUrl} maxLength={500} />
          </div>
          {brandName.trim() && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-primary/20 bg-accent/5 p-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-white/10 bg-black/40">
                {brandAvatarUrl
                  ? <SignedImg src={brandAvatarUrl} alt="" className="h-full w-full object-cover" />
                  : <Sparkles className="h-4 w-4 text-primary" />}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-foreground">{brandName.trim()}</div>
                <div className="text-[10px] uppercase tracking-widest text-primary">Host identity — shown on stage</div>
              </div>
            </div>
          )}
        </Section>

        <Section title="Profile Stats" icon={<Sparkles className="h-4 w-4 text-primary" />}>
          <label className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3">
            <span className="text-sm">Show tips received on my profile</span>
            <Switch aria-label="Show tips received" checked={showTips} onCheckedChange={async (v) => {
              if (!user) return;
              setShowTips(v);
              const { error } = await supabase.from("profiles").update({ show_tips: v }).eq("id", user.id);
              if (error) { setShowTips(!v); toast.error("Couldn't update setting"); } else toast.success(v ? "Tips now visible" : "Tips hidden");
            }} />
          </label>
        </Section>

        <Section title="Links & Socials" icon={<Share2 className="h-4 w-4 text-primary" />}>
          <div className="space-y-2">
            {socials.map((s, idx) => {
              const meta = SOCIAL_PROVIDERS.find((p) => p.key === s.provider);
              if (!meta) return null;
              return (
                <div key={s.provider} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-2 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-md text-foreground text-xs font-bold ${meta.color}`} title={meta.label}>{meta.label[0]}</div>
                  <input aria-label={`${meta.label} handle`} value={s.handle} onChange={(e) => setSocials((cur) => cur.map((c, i) => i === idx ? { ...c, handle: e.target.value } : c))} placeholder="@handle" className="min-w-0 w-full rounded-md border border-white/10 bg-black/30 px-2 py-1.5 text-xs" />
                  <input aria-label={`${meta.label} URL`} value={s.url} onChange={(e) => setSocials((cur) => cur.map((c, i) => i === idx ? { ...c, url: e.target.value } : c))} placeholder="https://" className="col-span-3 row-start-2 min-w-0 w-full rounded-md border border-white/10 bg-black/30 px-2 py-1.5 text-xs sm:col-span-1 sm:row-start-auto" />
                  <Switch aria-label={`Show ${meta.label}`} checked={s.enabled} onCheckedChange={(v) => setSocials((cur) => cur.map((c, i) => i === idx ? { ...c, enabled: v } : c))} />
                </div>
              );
            })}
          </div>
        </Section>

        <Section title="Music & Media Settings" icon={<Music2 className="h-4 w-4 text-primary" />}>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="text-[10px] uppercase tracking-widest text-foreground/40 w-20 shrink-0">Featured Track</div>
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded bg-gradient-to-br from-primary/40 to-accent/30"><Music className="h-4 w-4" /></div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">No Turning Back</div>
                  <div className="truncate text-xs text-foreground/50">{displayName || "Artist"}</div>
                </div>
              </div>
              <a href="/settings/music-media" className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10">Change</a>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="text-[10px] uppercase tracking-widest text-foreground/40 w-20 shrink-0">Featured Video</div>
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded bg-gradient-to-br from-primary/40 to-accent/30"><VideoIcon className="h-4 w-4" /></div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">No Turning Back (Official Video)</div>
                  <div className="truncate text-xs text-foreground/50">3:24</div>
                </div>
              </div>
              <a href="/settings/music-media" className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10">Change</a>
            </div>
          </div>
        </Section>

        <Section title="Upcoming Events" icon={<Calendar className="h-4 w-4 text-primary" />}>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs text-foreground/50">Add and manage your upcoming shows and events.</p>
            <button onClick={newEvent} className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"><Plus className="h-3 w-3" /> Add Event</button>
          </div>
          {editingEvent && (
            <div className="mb-3 space-y-2 rounded-lg border border-primary/30 bg-accent/[0.03] p-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-primary">{editingEvent.id ? "Edit event" : "New event"}</div>
              <input value={editingEvent.title ?? ""} onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })} placeholder="Event title" className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-primary" />
              <div className="grid min-w-0 gap-2 sm:grid-cols-2">
                <input type="datetime-local" value={editingEvent.starts_at ? new Date(editingEvent.starts_at).toISOString().slice(0, 16) : ""} onChange={(e) => setEditingEvent({ ...editingEvent, starts_at: e.target.value })} className="min-w-0 w-full rounded-md border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-primary" />
                <input value={editingEvent.location ?? ""} onChange={(e) => setEditingEvent({ ...editingEvent, location: e.target.value })} placeholder="Location (e.g. Atlanta, GA)" className="min-w-0 w-full rounded-md border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-primary" />
              </div>
              <input value={editingEvent.link_url ?? ""} onChange={(e) => setEditingEvent({ ...editingEvent, link_url: e.target.value })} placeholder="Ticket / info link (optional)" className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-primary" />
              <textarea value={editingEvent.description ?? ""} onChange={(e) => setEditingEvent({ ...editingEvent, description: e.target.value })} placeholder="Description (optional)" rows={2} className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none focus:border-primary" />
              <div className="flex justify-end gap-2 pt-1">
                <button onClick={() => setEditingEvent(null)} className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10">Cancel</button>
                <button onClick={saveEvent} disabled={savingEvent} className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent disabled:opacity-50">
                  {savingEvent && <Loader2 className="h-3 w-3 animate-spin" />} {editingEvent.id ? "Save changes" : "Add event"}
                </button>
              </div>
            </div>
          )}
          <div className="space-y-2">
            {events.length === 0 && !editingEvent && (
              <div className="rounded-lg border border-dashed border-white/10 bg-white/[0.02] p-6 text-center text-xs text-foreground/50">
                No events yet. Click <span className="text-primary font-semibold">Add Event</span> to create your first show.
              </div>
            )}
            {events.map((e) => {
              const d = new Date(e.starts_at);
              const month = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
              const day = String(d.getDate()).padStart(2, "0");
              const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
              return (
                <div key={e.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.02] p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <DateBlock month={month} day={day} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{e.title}</div>
                      <div className="truncate text-xs text-foreground/50">{e.location || "TBA"} • {time}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button onClick={() => setEditingEvent(e)} className="rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-xs hover:bg-white/10"><Pencil className="h-3 w-3 inline mr-1" />Edit</button>
                    <button onClick={() => removeEvent(e.id)} className="grid h-8 w-8 place-items-center rounded-md border border-primary/30 text-primary hover:bg-accent/10"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 text-center"><a href="/events" className="text-xs font-semibold text-primary hover:underline">View public events →</a></div>
        </Section>

        <Section title="Merch Store" icon={<ShoppingBag className="h-4 w-4 text-primary" />}>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs text-foreground/50">Manage the products in your official store.</p>
            <a href="/artist-store/manage" className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"><Plus className="h-3 w-3" /> Add Product</a>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {SAMPLE_MERCH.map((m) => (
              <div key={m.name} className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.02]">
                <div className="aspect-square bg-gradient-to-br from-zinc-800 to-black grid place-items-center text-foreground/30"><ShoppingBag className="h-6 w-6" /></div>
                <div className="p-2">
                  <div className="truncate text-xs font-semibold">{m.name}</div>
                  <div className="text-[11px] text-foreground/50">{m.price}</div>
                  <button className="mt-1.5 w-full rounded border border-white/10 bg-white/5 py-1 text-[10px] uppercase tracking-wider hover:bg-white/10">Edit</button>
                </div>
              </div>
            ))}
            <a href="/artist-store/manage" className="grid aspect-square place-items-center rounded-lg border border-dashed border-white/20 bg-white/[0.02] text-foreground/40 hover:bg-white/[0.04]">
              <div className="text-center"><Plus className="mx-auto h-5 w-5" /><div className="mt-1 text-[10px] uppercase tracking-wider">Add Product</div></div>
            </a>
          </div>
        </Section>

        <div className="sticky bottom-24 z-10 flex justify-center gap-3 rounded-xl border border-white/10 bg-background/90 p-3 backdrop-blur">
          <button onClick={() => window.location.reload()} className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm hover:bg-white/10">Reset Changes</button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save Changes
          </Button>
        </div>
      </div>

      {/* Right rail */}
      <aside className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]">
          <div className="px-4 pt-4">
            <div className="text-sm font-semibold">Profile Preview</div>
            <p className="text-xs text-foreground/50 mt-0.5">See how your profile appears to listeners.</p>
          </div>
          <div className="relative mt-3 aspect-[3/2]">
            {(bannerPreview || bannerUrl) ? <img src={bannerPreview || bannerUrl} className="absolute inset-0 h-full w-full object-cover" alt="" /> : <div className="absolute inset-0 bg-gradient-to-br from-primary/30 to-accent/30" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 h-20 w-20 overflow-hidden rounded-full border-4 border-background bg-black">
              {(avatarPreview || avatarUrl) ? <SignedImg src={avatarPreview || avatarUrl} className="h-full w-full object-cover" alt="" /> : <img src={defaultAvatar.url} alt="" className="h-full w-full object-cover" />}
              <div className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full bg-accent text-foreground"><CheckCircle2 className="h-3 w-3" /></div>
            </div>
          </div>
          <div className="pt-12 px-4 pb-4 text-center">
            <div className="text-lg font-black tracking-tight">{displayName || "Your Name"}</div>
            <div className="text-xs text-foreground/50">@{username || "username"}</div>
            <div className="mt-1 text-[11px] text-foreground/60">{location || "Add location"} {genres[0] && <>• {genres[0]}</>}</div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
              <Stat label="Followers" value={stats.followers} />
              <Stat label="Monthly" value={stats.monthly} />
              <Stat label="Streams" value={stats.streams} />
            </div>
            <a href="/profile" className="mt-3 block w-full rounded-lg bg-accent py-2 text-center text-xs font-bold uppercase tracking-wider text-foreground hover:bg-accent">View Profile</a>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="text-sm font-semibold">Upcoming Events Preview</div>
          <p className="text-xs text-foreground/50 mt-0.5">Your next 3 upcoming events.</p>
          <div className="mt-3 space-y-2">
            {events.length === 0 && <div className="text-xs text-foreground/40">No upcoming events.</div>}
            {events.slice(0, 3).map((e) => {
              const d = new Date(e.starts_at);
              const month = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
              const day = String(d.getDate()).padStart(2, "0");
              const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
              return (
                <div key={e.id} className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-2">
                  <DateBlock month={month} day={day} />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">{e.title}</div>
                    <div className="truncate text-[11px] text-foreground/50">{e.location || "TBA"} • {time}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 text-center"><a href="/events" className="text-xs font-semibold text-primary hover:underline">View Public Calendar</a></div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="text-sm font-semibold">Merch Store Preview</div>
          <p className="text-xs text-foreground/50 mt-0.5">See how your store appears to fans.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {SAMPLE_MERCH.slice(0, 3).map((m) => (
              <div key={m.name} className="overflow-hidden rounded-md border border-white/10 bg-white/[0.02]">
                <div className="aspect-square bg-gradient-to-br from-zinc-800 to-black grid place-items-center text-foreground/30"><ShoppingBag className="h-4 w-4" /></div>
                <div className="p-1.5">
                  <div className="truncate text-[10px] font-semibold">{m.name}</div>
                  <div className="text-[10px] text-foreground/50">{m.price}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 text-center"><a href="/artist-store/manage" className="text-xs font-semibold text-primary hover:underline">View Store</a></div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" /> Profile Tips</div>
          <ul className="mt-3 space-y-3 text-xs">
            <Tip icon={<Camera className="h-3.5 w-3.5" />} title="Add a clear profile photo" body="Profiles with a photo get more engagement." />
            <Tip icon={<BookText className="h-3.5 w-3.5" />} title="Write a strong bio" body="Tell your story and connect with fans." />
            <Tip icon={<Share2 className="h-3.5 w-3.5" />} title="Add your socials" body="Help fans find and follow you everywhere." />
            <Tip icon={<Music className="h-3.5 w-3.5" />} title="Keep your music updated" body="Add new releases to stay active." />
          </ul>
        </div>
      </aside>
    </div>
  );
}

const SAMPLE_EVENTS = [
  { month: "JUN", day: "21", title: "Tunevio Live Concert", location: "Atlanta, GA", time: "8:00 PM" },
  { month: "JUL", day: "13", title: "Summer Jam 2024", location: "Miami, FL", time: "7:00 PM" },
  { month: "AUG", day: "03", title: "Indie Artist Showcase", location: "Nashville, TN", time: "9:00 PM" },
];
const SAMPLE_MERCH = [
  { name: "Tunevio Hoodie", price: "$49.99" },
  { name: "Tunevio Tee", price: "$29.99" },
  { name: "Tunevio Hat", price: "$24.99" },
  { name: "Tunevio Chain", price: "$79.99" },
];

function DateBlock({ month, day }: { month: string; day: string }) {
  return (
    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-center">
      <div className="text-[9px] font-bold uppercase tracking-widest text-primary">{month}</div>
      <div className="text-base font-black leading-none mt-0.5">{day}</div>
    </div>
  );
}

function Section({ title, children, icon }: { title?: string; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="swara-settings-section border-b border-border py-6">
      {title && <div className="mb-4 flex items-center gap-2 text-sm font-semibold">{icon}{title}</div>}
      {children}
    </div>
  );
}
function Field({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="mb-5 last:mb-0">
      <div className="mb-2">
        <div className="text-sm font-semibold">{title}</div>
        {hint && <div className="text-xs text-foreground/50">{hint}</div>}
      </div>
      {children}
    </div>
  );
}
function Input({ label, value, onChange, maxLength, prefix, icon, disabled }: { label: string; value: string; onChange: (v: string) => void; maxLength?: number; prefix?: string; icon?: React.ReactNode; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] uppercase tracking-[0.25em] text-foreground/50">{label}</span>
      <div className={`flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 ${disabled ? "opacity-60" : "focus-within:border-primary/40"}`}>
        {prefix && <span className="text-sm text-foreground/40">{prefix}</span>}
        {icon}
        <input value={value} onChange={(e) => onChange(maxLength ? e.target.value.slice(0, maxLength) : e.target.value)} disabled={disabled} className="w-full bg-transparent py-2 text-sm focus:outline-none" />
      </div>
    </label>
  );
}
function Stat({ label, value }: { label: string; value: number }) {
  const fmt = value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1000 ? `${(value / 1000).toFixed(1)}K` : value.toString();
  return (
    <div>
      <div className="text-base font-black">{fmt}</div>
      <div className="text-[9px] uppercase tracking-widest text-foreground/40">{label}</div>
    </div>
  );
}
function Tip({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <li className="flex gap-2">
      <div className="mt-0.5 grid h-6 w-6 flex-shrink-0 place-items-center rounded-md bg-accent/20 text-primary">{icon}</div>
      <div>
        <div className="font-semibold text-foreground">{title}</div>
        <div className="text-foreground/50">{body}</div>
      </div>
    </li>
  );
}
