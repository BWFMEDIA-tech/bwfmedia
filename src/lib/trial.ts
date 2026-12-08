export const LISTENER_TRIAL_DAYS = 7;
export const ARTIST_TRIAL_DAYS = 30;
export const LABEL_TRIAL_DAYS = 30;
/** @deprecated kept for compatibility; listener trial length. */
export const FREE_TRIAL_DAYS = LISTENER_TRIAL_DAYS;

/** Trial length per plan. Card is always collected at checkout before the trial starts. */
export function getPlanTrialDays(planId: string): number {
  if (planId === "label_plan") return LABEL_TRIAL_DAYS;
  if (["artist_pro", "artist_monthly", "bwf_artist_membership_monthly"].includes(planId)) return ARTIST_TRIAL_DAYS;
  if (["listener_premium", "listener_fan_premium", "listener_student"].includes(planId)) return LISTENER_TRIAL_DAYS;
  return 0;
}
type Sub = { status?: string | null; current_period_end?: string | null } | null;

/** True when the member is trialing, paid, or in a canceled grace period. */
export function hasTrialAccess(sub: Sub, now = Date.now()): boolean {
  if (!sub?.status) return false;
  const end = sub.current_period_end ? new Date(sub.current_period_end).getTime() : null;
  if (["trialing", "active", "past_due"].includes(sub.status)) return !end || end > now;
  if (sub.status === "canceled") return !!end && end > now;
  return false;
}
