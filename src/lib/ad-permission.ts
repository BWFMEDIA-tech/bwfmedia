/**
 * Server-side copy of the advertising permission rule. No consent banner is shown,
 * so ad measurement never runs for visitors in consent regions or when the location is unknown.
 */
const CONSENT_COUNTRIES = new Set(
  "AT,BE,BG,HR,CY,CZ,DK,EE,FI,FR,DE,GR,HU,IE,IT,LV,LT,LU,MT,NL,PL,PT,RO,SK,SI,ES,SE,IS,LI,NO,GB,CH,RE,GP,MQ,GF,YT,MF,AX,CA".split(","),
);

export function serverPermitsAds(request: { country: string | null | undefined; globalPrivacyControl: boolean }): boolean {
  if (request.globalPrivacyControl) return false;
  const country = request.country?.trim().toUpperCase();
  if (!country || !/^[A-Z]{2}$/.test(country) || country === "XX" || country === "T1") return false;
  return !CONSENT_COUNTRIES.has(country);
}

/** One ID per sign-up, shared by the browser and server reports so the ad platform counts it once. */
export function artistSignupEventId(userId: string): string {
  return `artist-signup-${userId}`;
}
