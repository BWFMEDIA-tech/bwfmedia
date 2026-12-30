import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { readHostReferral, saveHostReferral } from "@/lib/host-referral";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { reportArtistSignup } from "@/lib/ad-tracking";
import avatarArtist from "@/assets/signup-avatar-artist.gif.asset.json";
import avatarDj from "@/assets/signup-avatar-dj.gif.asset.json";
import avatarHost from "@/assets/signup-avatar-host.gif.asset.json";
import avatarLabel from "@/assets/signup-avatar-label.gif.asset.json";
import avatarListener from "@/assets/signup-avatar-listener.gif.asset.json";
import { AccountScreen } from "@/components/auth/AccountScreen";
import { accountErrorMessage } from "@/lib/account-access";
import { useAuth } from "@/lib/auth-context";
import { ActivateArtistButton } from "@/components/artist/ActivateArtistButton";
import { AppleSignInButton } from "@/components/auth/AppleSignInButton";
import { finishAccountOAuth } from "@/lib/account-social";
import { signInAccountSocial } from "@/lib/account-native-social";
import { requireSafetyAgreement } from "@/lib/content-safety";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ACCOUNT_TYPE_LABEL, SIGNUP_STEPS, buildSignupMetadata, needsAdminApproval, stepProblem, type SignupField } from "@/lib/account-verification";
import { onboardingDone, onboardingRoute, parseAccountType, pendingOnboarding, readSignupChoice, saveSignupChoice } from "@/lib/role-onboarding";
import { celebrateListener } from "@/lib/listener-celebration";
import { ProfilePhotoEditor } from "@/components/profile/ProfilePhotoEditor";
import { useSaveProfilePhoto } from "@/components/profile/useSaveProfilePhoto";
import { signupPhotoProblem } from "@/lib/signup-photo";

type SignupPersona = "artist" | "dj" | "host" | "label" | "listener";
const SIGNUP_PERSONAS: { key: SignupPersona; role: "artist" | "listener" | "host"; title: string; tagline: string; src: string }[] = [
  { key: "listener", role: "listener", title: "Listener", tagline: "Watch, listen and engage", src: avatarListener.url },
  { key: "artist", role: "artist", title: "Music Artist", tagline: "Create, release and perform", src: avatarArtist.url },
  { key: "host", role: "host", title: "Live Host", tagline: "Host rooms and battles, and earn", src: avatarHost.url },
  { key: "dj", role: "artist", title: "DJ", tagline: "Mix, spin and go live", src: avatarDj.url },
  { key: "label", role: "artist", title: "Record Label", tagline: "Grow and manage your roster", src: avatarLabel.url },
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

const FIELD = "rounded-md border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none transition-colors";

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
    // A role in the link wins; otherwise restore the card picked before a refresh.
    const linked = parseAccountType(qs.get("as"));
    const chosen = linked ?? readSignupChoice();
    const card = SIGNUP_PERSONAS.find((p) => p.key === chosen);
    if (card) {
      setRole(card.role);
      setPersona(card.key);
      saveSignupChoice(card.key);
      if (linked === "artist") setArtistEntry(true);
    }
  }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [app, setApp] = useState<Record<string, string>>({});
  const setField = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setApp((a) => ({ ...a, [k]: e.target.value }));
  const [loading, setLoading] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"apple" | null>(null);
  const [safetyAccepted, setSafetyAccepted] = useState(false);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const saveProfilePhoto = useSaveProfilePhoto();
  useEffect(() => {
    if (!photo) { setPhotoPreview(null); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const steps = persona ? SIGNUP_STEPS[persona] : [];
  const detailsPages = [...steps.map((s) => s.id), "photo", "account"];
  const detailsSection = detailsPages[detailsPage];
  const currentStep = steps[detailsPage];
  const lastDetailsPage = detailsPage === detailsPages.length - 1;

  const renderField = (field: SignupField) => {
    const value = app[field.key] ?? "";
    if (field.kind === "check") return (
      <label key={field.key} className="flex items-start gap-2 text-xs leading-relaxed text-bone/85">
        <input required type="checkbox" checked={value === "yes"} onChange={(e) => setApp((a) => ({ ...a, [field.key]: e.target.checked ? "yes" : "" }))} className="mt-0.5" />
        {field.label}
      </label>
    );
    if (field.kind === "textarea") return (
      <textarea key={field.key} required={field.required} placeholder={field.label} aria-label={field.label} value={value} onChange={setField(field.key)} rows={4} maxLength={1000} className={`${FIELD} resize-none`} />
    );
    if (field.kind === "date") return (
      <label key={field.key} className="text-xs text-bone/70">{field.label}
        <input required={field.required} type="date" value={value} onChange={setField(field.key)} className={`${FIELD} mt-1 w-full`} />
      </label>
    );
    return (
      <input key={field.key} required={field.required} type={field.kind === "tel" ? "tel" : "text"} placeholder={field.label} aria-label={field.label} value={value} onChange={setField(field.key)} maxLength={300} className={FIELD} />
    );
  };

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
      // Only a brand-new account continues into the picked role's plans; an
      // existing member signing in here keeps their usual destination.
      const { data: signedIn } = await supabase.auth.getUser();
      const owed = signedIn.user ? pendingOnboarding(signedIn.user, onboardingDone(signedIn.user.id), persona) : null;
      if (owed) {
        if (owed === "listener" && signedIn.user) {
          celebrateListener(`registration:${signedIn.user.id}`);
          toast.success("Welcome to Tunevio!");
        }
        await nav({ ...onboardingRoute(owed, []), replace: true });
      }
      else await nav({ to: outcome.destination, replace: true });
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
    const photoProblem = signupPhotoProblem(photo);
    if (photoProblem) { toast.error(photoProblem); return; }
    try { requireSafetyAgreement(safetyAccepted); } catch (error) { toast.error(error instanceof Error ? error.message : 'Please accept the terms'); return; }
    // Strong password: 8+ chars, upper, lower, number
    const strong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!strong.test(password)) {
      return toast.error("Password must be 8+ chars with upper, lower, and a number.");
    }
    setLoading(true);
    if (!persona) { setLoading(false); return; }
    const meta: Record<string, unknown> = {
      ...buildSignupMetadata(persona, app),
      terms_accepted_at: new Date().toISOString(),
      terms_version: '2026-11-23',
    };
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
    // Only a genuinely new artist account counts; a repeat email returns no identities.
    if (role === "artist" && data.user && (data.user.identities?.length ?? 0) > 0) {
      void reportArtistSignup(data.user.id);
    }
    if (persona === "listener" && data.user) {
      celebrateListener(`registration:${data.user.id}`);
      toast.success("Welcome to Tunevio!");
    }
    if (data.session) {
      if (photo && data.user) {
        try { await saveProfilePhoto(data.user.id, photo); }
        catch { toast.error("Your account was created. Save your profile picture after signing in to finish registration."); }
      }
      await nav({ ...onboardingRoute(persona, []), replace: true });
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
    <AccountScreen details={step === "details"} className="tunevio-signup-card">
        <h1 className="tunevio-account-heading text-center font-bold uppercase text-foreground">
          {step === "details" ? (artistEntry ? "Artist sign up" : persona ? `${ACCOUNT_TYPE_LABEL[persona]} sign up` : "Join Tunevio") : <>
            Your music. <span className="text-primary">Your stage.</span><br />Your Tunevio.
          </>}
        </h1>
        <p className="tunevio-account-subtitle text-center text-muted-foreground">Choose how you want to experience Tunevio.</p>

        {!confirmationPending && step === "role" && (
          <>
            <div className="tunevio-signup-personas" role="radiogroup" aria-label="Account type">
              {SIGNUP_PERSONAS.map((p) => {
                const active = persona === p.key;
                return (
                  <Button
                    variant="ghost"
                    key={p.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => { setPersona(p.key); setRole(p.role); saveSignupChoice(p.key); }}
                    className="signup-persona-card tunevio-persona-grid-card"
                    data-persona={p.key}
                    aria-label={p.title}
                    data-active={active}
                  >
                    <img src={p.src} alt={`${p.title} avatar`} loading="lazy" data-crop className="tunevio-persona-image" />
                    {active && <span className="tunevio-persona-check"><Check aria-hidden="true" /></span>}
                    <span className="tunevio-persona-caption">
                      <span className="tunevio-persona-title">{p.title}</span>
                      <span className="tunevio-persona-tagline">{p.tagline}</span>
                    </span>
                  </Button>
                );
              })}
            </div>
            <Button
              type="button"
              disabled={!role}
              onClick={() => { setDetailsPage(0); setStep("details"); }}
              className="tunevio-account-continue w-full"
            >
              Continue <ArrowRight aria-hidden="true" />
            </Button>
          </>
        )}

        {!confirmationPending && step === "role" && <div className="tunevio-account-social">
          <div className="tunevio-account-divider"><span />OR<span /></div>
          <AppleSignInButton variant="black" size="compact" className="w-full border border-border" onClick={() => onSocial("apple")} disabled={loading || !!socialLoading} aria-busy={socialLoading === "apple"} />
        </div>}

        {confirmationPending && (
          <div role="status" className="mt-4 text-sm text-bone">
            <p>Check your email to confirm your account.</p>
            <p className="mt-2">After signing in, save your profile picture to finish registration.</p>
            {persona && needsAdminApproval(persona) && <p className="mt-2 text-bone/80">After you confirm, the Tunevio team reviews your application. You can follow its status under Settings, Verification.</p>}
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
                const problem = detailsSection === "photo" ? signupPhotoProblem(photo) : currentStep ? stepProblem(currentStep.fields, app) : null;
                if (problem) { toast.error(problem); return; }
                setDetailsPage(detailsPage + 1);
                return;
              }
              void submit(event);
            }} className="flex flex-col gap-3">
              {currentStep && (currentStep.legend ? (
                <fieldset className="mt-1 flex flex-col gap-3 rounded-md border border-border p-3">
                  <legend className="px-1 text-[10px] uppercase tracking-[0.2em] text-bone/70">{currentStep.legend}</legend>
                  {currentStep.fields.map(renderField)}
                </fieldset>
              ) : currentStep.fields.map(renderField))}
              {detailsSection === "photo" && <section className="space-y-3 text-center">
                <h2 className="text-lg font-semibold">{persona === "label" ? "Label logo" : "Profile picture"} <span className="text-primary">(required)</span></h2>
                {photoPreview ? <>
                  <img src={photoPreview} alt="Your saved profile picture" className="mx-auto h-32 w-32 rounded-full object-cover" />
                  <p className="text-sm text-primary">Picture ready</p>
                  <Button type="button" variant="ghost" onClick={() => setPhoto(null)}>Change picture</Button>
                </> : <ProfilePhotoEditor saveLabel="Use this picture" onSave={async (blob) => { setPhoto(blob); }} />}
              </section>}
              {detailsSection === "account" && <>
              <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
                className={FIELD} />
              <input type="password" required minLength={8} placeholder="Password (8+ chars, upper, lower, number)" value={password} onChange={(e) => setPassword(e.target.value)}
                className={FIELD} />
              </>}
              <Button type="submit" disabled={loading || (detailsSection === "photo" && !photo) || (lastDetailsPage && (!safetyAccepted || !photo))}>
                {!lastDetailsPage ? "Continue" : loading ? "Creating…" : "Create account"}
              </Button>
            </form>
          </>
        )}

        <div className="mt-5 text-xs text-bone/60 text-center">
          Already have an account? <Link to="/login" className="text-blood hover:text-blood-glow transition-colors">Sign in</Link>
        </div>

        {!confirmationPending && (step === "role" || detailsSection === "account") && <div className="mt-4 flex items-start gap-3 border-t border-border pt-4">
          <Checkbox id="signup-safety-agreement" checked={safetyAccepted} onCheckedChange={value => setSafetyAccepted(value === true)} className="mt-1" />
          <label htmlFor="signup-safety-agreement" className="text-xs leading-relaxed text-foreground">I agree to the <Link to="/terms" className="text-primary underline">Terms of Service</Link> and <Link to="/privacy" className="text-primary underline">Privacy Policy</Link>. TUNEVIO has zero tolerance for objectionable content or abusive users.</label>
        </div>}
    </AccountScreen>
  );
}
