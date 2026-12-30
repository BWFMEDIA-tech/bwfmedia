// Navigation and presentation only: which existing plans each signup role sees
// and where it lands. Roles, approval and entitlements stay server-decided.
import { needsAdminApproval, type AccountType } from "./account-verification";
import type { TunevioPlanId } from "./tunevio-subscriptions.functions";

const TYPES: readonly AccountType[] = ["listener", "artist", "host", "dj", "label"];

export function parseAccountType(value: unknown): AccountType | null {
  return typeof value === "string" && (TYPES as readonly string[]).includes(value) ? (value as AccountType) : null;
}

type RoleOnboarding = {
  plans: readonly TunevioPlanId[];
  dashboard: "/home" | "/artist-dashboard" | "/stream-studio" | "/labels";
  /** Role an approved member holds; without it a reviewed type lands on its verification status. */
  unlockRole: "host" | "artist" | null;
  heading: string;
  intro: string;
  earning: readonly string[];
  skipLabel: string;
};

const ARTIST_EARNING = [
  "Earn a share of streaming royalties from qualified streams of your music.",
  "Sell merchandise and keep 100% of your net merchandise profit.",
  "Sell Pay What You Want music with Artist Pro or the Label Plan.",
] as const;

export const ROLE_ONBOARDING: Record<AccountType, RoleOnboarding> = {
  listener: {
    plans: ["listener_premium", "listener_fan_premium", "listener_student"], dashboard: "/home", unlockRole: null,
    heading: "Listener plans", intro: "Listening on Tunevio is free. Upgrade whenever you like, or keep listening free.",
    earning: [], skipLabel: "Continue with free listening",
  },
  artist: {
    plans: ["artist_starter", "artist_pro"], dashboard: "/artist-dashboard", unlockRole: null,
    heading: "Artist plans", intro: "Start free with Artist Starter, or unlock more tools with Artist Pro.",
    earning: ARTIST_EARNING, skipLabel: "Continue free with Artist Starter",
  },
  host: {
    plans: [], dashboard: "/stream-studio", unlockRole: "host",
    heading: "Live Host", intro: "Hosting on Tunevio is free.", earning: [], skipLabel: "Continue",
  },
  dj: {
    plans: [], dashboard: "/artist-dashboard", unlockRole: "artist",
    heading: "DJ", intro: "There is no DJ plan to choose right now.", earning: [], skipLabel: "Continue",
  },
  label: {
    plans: ["label_plan"], dashboard: "/labels", unlockRole: "artist",
    heading: "Label plans", intro: "The Label Plan adds the label panel, roster invites and team roles. You can add it later.",
    earning: ["See combined roster earnings in one place.", "Sell Pay What You Want music with the Label Plan."],
    skipLabel: "Skip for now",
  },
};

export type OnboardingDestination = RoleOnboarding["dashboard"] | "/settings/verification";

/** Where a role lands after onboarding. Unapproved hosts, DJs and labels see their application status, never a locked tool. */
export function onboardingDashboard(type: AccountType, roles: readonly string[]): OnboardingDestination {
  const cfg = ROLE_ONBOARDING[type];
  if (needsAdminApproval(type) && cfg.unlockRole && !roles.includes(cfg.unlockRole) && !roles.includes("admin")) return "/settings/verification";
  return cfg.dashboard;
}

const NEW_ACCOUNT_MS = 72 * 60 * 60 * 1000;
type NewUser = { created_at?: string | null; user_metadata?: Record<string, unknown> | null };

/** Role onboarding owed to a newly registered member. Existing accounts are never sent through it. */
export function pendingOnboarding(user: NewUser, alreadyDone: boolean, fallback: AccountType | null = null, now = Date.now()): AccountType | null {
  if (alreadyDone || !user.created_at) return null;
  const age = now - new Date(user.created_at).getTime();
  if (!(age >= 0 && age < NEW_ACCOUNT_MS)) return null;
  const application = user.user_metadata?.["application"];
  const saved = application && typeof application === "object" ? (application as Record<string, unknown>)["account_type"] : null;
  return parseAccountType(saved) ?? fallback;
}

const CHOICE_KEY = "tunevio:signup-role";
const doneKey = (userId: string) => `tunevio:onboarded:${userId}`;

/** The role card picked on the signup screen, kept for this browser tab so a refresh keeps it. */
export function saveSignupChoice(type: AccountType) { try { window.sessionStorage.setItem(CHOICE_KEY, type); } catch { /* optional */ } }
export function readSignupChoice(): AccountType | null { try { return parseAccountType(window.sessionStorage.getItem(CHOICE_KEY)); } catch { return null; } }
export function onboardingDone(userId: string): boolean { try { return window.localStorage.getItem(doneKey(userId)) === "1"; } catch { return true; } }
export function markOnboardingDone(userId: string) { try { window.localStorage.setItem(doneKey(userId), "1"); window.sessionStorage.removeItem(CHOICE_KEY); } catch { /* optional */ } }

export type OnboardingRoute =
  | { to: "/pricing"; search: { for: AccountType; welcome: true } }
  | { to: OnboardingDestination };

/** First stop for a new member: the role's plans, or straight to its dashboard when it has none. */
export function onboardingRoute(type: AccountType, roles: readonly string[]): OnboardingRoute {
  return ROLE_ONBOARDING[type].plans.length ? { to: "/pricing", search: { for: type, welcome: true } } : { to: onboardingDashboard(type, roles) };
}
