export function micDropCountdown(startsAt: string, now: number) {
  const deadline = Date.parse(startsAt);
  if (!Number.isFinite(deadline) || !Number.isFinite(now)) return null;
  const total = Math.max(0, Math.ceil((deadline - now) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    reached: total === 0,
  };
}