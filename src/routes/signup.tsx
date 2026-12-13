import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { readHostReferral, saveHostReferral } from "@/lib/host-referral";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import avatarArtist from "@/assets/signup-avatar-artist.gif.asset.json";
import avatarDj from "@/assets/signup-avatar-dj.gif.asset.json";
import avatarHost from "@/assets/signup-avatar-host.gif.asset.json";
import avatarLabel from "@/assets/signup-avatar-label.gif.asset.json";
import avatarListener from "@/assets/signup-avatar-listener.gif.asset.json";
import heroRapperVideo from "@/assets/hero-rapper.mp4.asset.json";
import { accountErrorMessage } from "@/lib/account-access";
import { useAuth } from "@/lib/auth-context";
import { ActivateArtistButton } from "@/components/artist/ActivateArtistButton";
import { AppleSignInButton } from "@/components/auth/AppleSignInButton";
import { finishAccountOAuth } from "@/lib/account-social";
import { signInAccountSocial } from "@/lib/account-native-social";
import { requireSafetyAgreement } from "@/lib/content-safety";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

type SignupPersona = "artist" | "dj" | "host" | "label" | "listener";
const SIGNUP_PERSONAS: { key: SignupPersona; role: "artist" | "listener" | "host"; title: string; tagline: string; src: string }[] = [
  { key: "artist", role: "artist", title: "Music Artist", tagline: "Create, release and perform", src: avatarArtist.url },
  { key: "dj", role: "artist", title: "DJ", tagline: "Mix, spin and go live", src: avatarDj.url },
  { key: "host", role: "host", title: "Live Host", tagline: "Host rooms and battles, and earn", src: avatarHost.url },
  { key: "label", role: "artist", title: "Record Label", tagline: "Grow and manage your roster", src: avatarLabel.url },
  { key: "listener", role: "listener", title: "Listener", tagline: "Watch, listen and engage", src: avatarListener.url },
];

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [
    { title: "Sign Up — Tunevio" },
    { name: "description", content: "Join Tunevio as an artist, listener or host. Your music. Your stage. Your audience." },
    { property: "og:title", content: "Sign Up — Tunevio" },
    { property: "og:description", content: "Join Tunevio as an artist, listener or host. Your music. Your stage. Your audience." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: SignupPage,
});

const FIELD = "rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors";

function SignupPage() {
  const auth = useAuth();
  const nav = useNavigate();
  const [step, setStep] = useState<"role" | "details">("role");
  const [detailsPage, setDetailsPage] = useState(0);
  const [role, setRole] = useState<"artist" | "listener" | "host" | null>(null);
  const [persona, setPersona] = useState<SignupPersona | null>(null);
  const [artistEntry, setArtistEntry] = useState(false);
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const ref = qs.get("ref");
    if (ref) saveHostReferral({ hostId: ref, source: "link" });
    const as = qs.get("as");
    if (as === "artist" || as === "listener" || as === "host") {
      setRole(as);
      setPersona(as);
      if (as === "artist") setArtistEntry(true);
    }
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [stageName, setStageName] = useState("");
  const [genre, setGenre] = useState("");
  const [interests, setInterests] = useState("");
  const [app, setApp] = useState<Record<string, string>>({});
  const setField = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setApp((a) => ({ ...a, [k]: e.target.value }));
  const [loading, setLoading] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"apple" | null>(null);
  const [safetyAccepted, setSafetyAccepted] = useState(false);
  const detailsPages = persona === "listener" ? ["profile", "account"] : persona === "artist" ? ["profile", "private", "account"] : ["profile", "application", "private", "account"];
  const detailsSection = detailsPages[detailsPage];
  const lastDetailsPage = detailsPage === detailsPages.length - 1;

  async function onSocial(provider: "apple") {
    if (loading || socialLoading || auth.user) return;
    try { requireSafetyAgreement(safetyAccepted); } catch (error) { toast.error(error instanceof Error ? error.message : 'Please accept the terms'); return; }
    setSocialLoading(provider);
    try {
      // OAuth uses the existing confirmed-account/profile lifecycle. Never grant
      // host or artist privileges from this client-side role picker.
      const result = await signInAccountSocial(provider);
      const outcome = await finishAccountOAuth(result, async () => {
        const { data, error } = await supabase.auth.getUser();
        return { user: data.user, error };
      });
      try { window.localStorage.setItem("tunevio:has-account", "1"); } catch { /* Optional browser preference. */ }
      if (outcome.redirected) return;
      await nav({ to: outcome.destination, replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to connect. Please try again.");
    } finally {
      setSocialLoading(null);
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (auth.user) return;
    if (!role || loading || socialLoading) return;
    try { requireSafetyAgreement(safetyAccepted); } catch (error) { toast.error(error instanceof Error ? error.message : 'Please accept the terms'); return; }
    // Strong password: 8+ chars, upper, lower, number
    const strong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!strong.test(password)) {
      return toast.error("Password must be 8+ chars with upper, lower, and a number.");
    }
    setLoading(true);
    const meta: Record<string, unknown> = {
      display_name: displayName,
      role,
      terms_accepted_at: new Date().toISOString(),
      terms_version: '2026-11-23',
    };
    if (role === "artist") {
      if (stageName) meta.stage_name = stageName;
      if (genre) meta.genre = genre;
    } else {
      if (interests) meta.interests = interests.split(",").map((s) => s.trim()).filter(Boolean);
    }
    if (persona && persona !== "listener") {
      meta.application = { ...app, account_type: persona };
    }
    const ref = readHostReferral();
    if (ref) {
      meta.referred_by = ref.hostId;
      meta.referral_source = ref.source;
      if (ref.streamId) meta.referral_stream_id = ref.streamId;
    }
    try {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: {
        emailRedirectTo: window.location.origin + "/login",
        data: meta,
      },
    });
    if (error) {
      return toast.error(accountErrorMessage(error, "signup"));
    }
    // The account now exists on this device — future visits to the public
    // welcome page should go to sign-in, not back to the landing page.
    try {
      window.localStorage.setItem("tunevio:has-account", "1");
    } catch {
      // Storage unavailable — skip the remember step.
    }
    if (data.session) {
      await nav({ to: "/home", replace: true });
    } else {
      setConfirmationPending(true);
      toast.success("Check your email to confirm your account");
    }
    } catch {
      toast.error(accountErrorMessage({}, "signup"));
    } finally {
      setLoading(false);
    }
  };

  if (auth.loading) return <div className="grid min-h-96 place-items-center text-muted-foreground">Loading…</div>;
  if (auth.user) return <div className="mx-auto max-w-md space-y-5 px-4 py-12 text-center">
    <h1 className="text-2xl font-semibold">Your artist profile</h1>
    <ActivateArtistButton>Continue to my artist profile</ActivateArtistButton>
    <Link to="/settings/profile" className="block text-sm text-primary">Edit existing profile</Link>
  </div>;

  return (
    <div className="tunevio-account-screen relative bg-background text-bone">
      <video
        className="absolute inset-0 w-full h-full object-cover opacity-90 brightness-150 contrast-110 saturate-115"
        src={heroRapperVideo.url}
        autoPlay
        muted
        loop
        playsInline
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/10 to-black/35" />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: "radial-gradient(60% 50% at 50% 30%, rgba(0,230,255,0.14), transparent 70%)" }}
      />

      <div data-details={step === "details"} className="tunevio-account-card tunevio-signup-card relative z-10 w-full max-w-sm rounded-2xl border border-border bg-background/35 backdrop-blur-[3px] p-4 sm:p-8">
        <div className="inline-flex w-fit items-center gap-2 rounded-full bg-blood/90 px-3 py-1 mb-5">
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          <span className="font-cond tracking-[0.3em] text-[10px] uppercase text-white font-bold">
            Tunevio
          </span>
        </div>
        <h1 className="font-display text-4xl uppercase text-bone leading-[0.9]">
          {artistEntry ? "Artist" : "Get On"}
          <br />
          <span
            className="bg-clip-text text-transparent"
            style={{ backgroundImage: "var(--gradient-blood)" }}
          >
            {artistEntry ? "Sign Up." : "Stage."}
          </span>
        </h1>
        <p className="mt-3 mb-6 text-sm text-bone/85 [text-shadow:0_1px_10px_rgba(0,0,0,0.85)]">Your music. Your stage. Your audience.</p>

        {!confirmationPending && step === "role" && (
          <>
            <p className="font-cond tracking-[0.3em] text-[10px] uppercase text-blood font-bold mb-3 [text-shadow:0_1px_10px_rgba(0,0,0,0.9)]">I'm joining as a…</p>
            <div className="tunevio-signup-personas mt-1 mb-5 flex snap-x snap-mandatory gap-3 overflow-x-auto py-5" role="radiogroup" aria-label="Account type">
              {SIGNUP_PERSONAS.map((p) => {
                const active = persona === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => { setPersona(p.key); setRole(p.role); }}
                    className={`signup-persona-card relative w-[46%] max-w-[220px] shrink-0 snap-center overflow-hidden rounded-2xl text-left transition-all duration-300 ${active ? "z-10 scale-[1.08] -translate-y-1" : "opacity-80"}`}
                    data-active={active}
                  >
                    <img src={p.src} alt={`${p.title} avatar`} loading="lazy" data-crop className="aspect-[3/4] w-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-3">
                      <div className="font-display text-sm uppercase leading-tight text-bone">{p.title}</div>
                      <div className="text-[10px] leading-tight text-bone/70">{p.tagline}</div>
                    </div>
                  </button>
                );
              })}
            </div>
            <Button
              type="button"
              disabled={!role}
              onClick={() => { setDetailsPage(0); setStep("details"); }}
              className="w-full"
            >
              Continue
            </Button>
          </>
        )}

        {!confirmationPending && step === "role" && <div className="mb-5">

          <AppleSignInButton size="compact" className="w-full" onClick={() => onSocial("apple")} disabled={loading || !!socialLoading} aria-busy={socialLoading === "apple"} />
        </div>}

        {confirmationPending && (
          <div role="status" className="mt-4 text-sm text-bone">
            <p>Check your email to confirm your account.</p>
            <p className="mt-2 text-bone/60">Open the confirmation link in your inbox or spam folder, then sign in. If you already have an account, sign in or reset your password.</p>
          </div>
        )}
        {!confirmationPending && step === "details" && (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => detailsPage > 0 ? setDetailsPage(detailsPage - 1) : setStep("role")}
              className="mb-2"
            >
              ← {detailsPage > 0 ? "Back" : "Change account type"}
            </Button>
            <p className="mb-2 text-xs text-muted-foreground" aria-live="polite">Step {detailsPage + 1} of {detailsPages.length}</p>
            <form onSubmit={(event) => {
              if (!lastDetailsPage) {
                event.preventDefault();
                setDetailsPage(detailsPage + 1);
                return;
              }
              void submit(event);
            }} className="flex flex-col gap-3">
              {detailsSection === "profile" && <>
              <input required placeholder={role === "listener" ? "Username" : "Display name"} value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
              {role === "artist" && (
                <>
                  <input placeholder="Stage name (optional)" value={stageName} onChange={(e) => setStageName(e.target.value)}
                    className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
                  <input placeholder="Genre (optional)" value={genre} onChange={(e) => setGenre(e.target.value)}
                    className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
                </>
              )}
              {role === "listener" && (
                <input placeholder="Interests, comma separated (optional)" value={interests} onChange={(e) => setInterests(e.target.value)}
                  className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
              )}
              {persona === "artist" && (<>
                  <input required placeholder="Independent or signed?" value={app.signed_status ?? ""} onChange={setField("signed_status")} className={FIELD} />
                  <input placeholder="Secondary genre (optional)" value={app.secondary_genre ?? ""} onChange={setField("secondary_genre")} className={FIELD} />
              </>)}
              </>}
              {detailsSection === "application" && <>
              {persona === "dj" && (<>
                  <input required placeholder="Years of DJ experience" value={app.years_experience ?? ""} onChange={setField("years_experience")} className={FIELD} />
                  <input required placeholder="City / region" value={app.city ?? ""} onChange={setField("city")} className={FIELD} />
                  <input placeholder="Equipment you use (optional)" value={app.equipment ?? ""} onChange={setField("equipment")} className={FIELD} />
                  <input placeholder="Event availability (optional)" value={app.availability ?? ""} onChange={setField("availability")} className={FIELD} />
              </>)}
              {persona === "host" && (<>
                  <input required placeholder="What do you host? (topic / show)" value={app.hosting_bio ?? ""} onChange={setField("hosting_bio")} className={FIELD} />
                  <input required placeholder="Hosting experience" value={app.years_experience ?? ""} onChange={setField("years_experience")} className={FIELD} />
                  <input placeholder="Demo or stream link (optional)" value={app.demo_link ?? ""} onChange={setField("demo_link")} className={FIELD} />
                  <input placeholder="Availability (optional)" value={app.availability ?? ""} onChange={setField("availability")} className={FIELD} />
              </>)}
              {persona === "label" && (<>
                  <input required placeholder="Label / company name" value={app.label_name ?? ""} onChange={setField("label_name")} className={FIELD} />
                  <input placeholder="Website (optional)" value={app.website ?? ""} onChange={setField("website")} className={FIELD} />
                  <input required placeholder="Business type (e.g. indie label, management)" value={app.business_type ?? ""} onChange={setField("business_type")} className={FIELD} />
                  <input required placeholder="Number of artists represented" value={app.roster_size ?? ""} onChange={setField("roster_size")} className={FIELD} />
              </>)}
              </>}
              {detailsSection === "private" && persona && persona !== "listener" && (
                <fieldset className="mt-1 flex flex-col gap-3 rounded-md border border-white/10 p-3">
                  <legend className="px-1 text-[10px] uppercase tracking-[0.2em] text-bone/70">Private — reviewed by Tunevio, never shown publicly</legend>
                  <div className="grid grid-cols-2 gap-2">
                    <input required placeholder="Legal first name" value={app.legal_first_name ?? ""} onChange={setField("legal_first_name")} className={FIELD} />
                    <input required placeholder="Legal last name" value={app.legal_last_name ?? ""} onChange={setField("legal_last_name")} className={FIELD} />
                  </div>
                  <label className="text-xs text-bone/70">Date of birth
                    <input required type="date" value={app.date_of_birth ?? ""} onChange={setField("date_of_birth")} className={`${FIELD} mt-1 w-full`} />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input required placeholder="Country" value={app.country ?? ""} onChange={setField("country")} className={FIELD} />
                    <input placeholder="State / region" value={app.state_province ?? ""} onChange={setField("state_province")} className={FIELD} />
                  </div>
                  {persona === "artist" && (
                    <label className="flex items-start gap-2 text-xs text-bone/80">
                      <input required type="checkbox" checked={app.rights_ack === "yes"} onChange={(e) => setApp((a) => ({ ...a, rights_ack: e.target.checked ? "yes" : "" }))} className="mt-0.5" />
                      I own or control the rights to the music I upload.
                    </label>
                  )}
                </fieldset>
              )}
              {detailsSection === "account" && <>
              <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
              <input type="password" required minLength={8} placeholder="Password (8+ chars, upper, lower, number)" value={password} onChange={(e) => setPassword(e.target.value)}
                className="rounded-md border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone placeholder:text-bone/40 focus:border-blood/60 focus:outline-none transition-colors" />
              </>}
              <Button type="submit" disabled={loading || (lastDetailsPage && !safetyAccepted)}>
                {!lastDetailsPage ? "Continue" : loading ? "Creating…" : "Create account"}
              </Button>
            </form>
          </>
        )}

        <div className="mt-5 text-xs text-bone/60 text-center">
          Already have an account? <Link to="/login" className="text-blood hover:text-blood-glow transition-colors">Sign in</Link>
        </div>

        {!confirmationPending && (step === "role" || detailsSection === "account") && <div className="mt-4 flex items-start gap-3 border-t border-white/10 pt-4">
          <Checkbox id="signup-safety-agreement" checked={safetyAccepted} onCheckedChange={value => setSafetyAccepted(value === true)} className="mt-1" />
          <label htmlFor="signup-safety-agreement" className="text-xs leading-relaxed text-foreground">I agree to the <Link to="/terms" className="text-primary underline">Terms of Service</Link> and <Link to="/privacy" className="text-primary underline">Privacy Policy</Link>. TUNEVIO has zero tolerance for objectionable content or abusive users.</label>
        </div>}
      </div>
    </div>
  );
}
