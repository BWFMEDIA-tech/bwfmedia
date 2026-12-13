// Role-specific signup requirements and verification wording shared by signup,
// the member's verification page and the admin review screen. The database
// decides roles and status; this module only describes forms and labels.

export type AccountType = "listener" | "artist" | "dj" | "host" | "label";
export type ReviewedAccountType = "host" | "dj" | "label";
export const REVIEWED_ACCOUNT_TYPES: readonly ReviewedAccountType[] = ["host", "dj", "label"];

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  listener: "Listener", artist: "Music Artist", dj: "DJ", host: "Live Host", label: "Record Label",
};

/** Only these account types wait for an administrator before gaining their tools. */
export function needsAdminApproval(type: AccountType): type is ReviewedAccountType {
  return (REVIEWED_ACCOUNT_TYPES as readonly string[]).includes(type);
}

export type FieldKind = "text" | "textarea" | "date" | "tel" | "check";
export type SignupField = { key: string; label: string; kind?: FieldKind; required?: boolean };
export type SignupStep = { id: string; legend?: string; fields: SignupField[] };

const req = (key: string, label: string, kind: FieldKind = "text"): SignupField => ({ key, label, kind, required: true });
const opt = (key: string, label: string, kind: FieldKind = "text"): SignupField => ({ key, label: `${label} (optional)`, kind });
const agree = (key: string, label: string): SignupField => ({ key, label, kind: "check", required: true });

const identity = (legend: string): SignupStep => ({
  id: "private", legend, fields: [
    req("legal_first_name", "Legal first name"), req("legal_last_name", "Legal last name"),
    req("date_of_birth", "Date of birth", "date"), req("country", "Country"), opt("state_province", "State / region"),
  ],
});
const PRIVATE = "Private — reviewed by Tunevio, never shown publicly";

/** Application steps for each account type. The email and password step is added by the signup page. */
export const SIGNUP_STEPS: Record<AccountType, SignupStep[]> = {
  listener: [
    { id: "profile", fields: [req("display_name", "Username"), opt("interests", "Interests, comma separated")] },
    { id: "private", legend: PRIVATE, fields: [
      req("legal_first_name", "Legal first name"), req("legal_last_name", "Legal last name"), req("date_of_birth", "Date of birth", "date"),
    ] },
  ],
  artist: [
    { id: "profile", fields: [
      req("display_name", "Display name"), req("stage_name", "Artist / stage name"), req("genre", "Music genre"),
      req("signed_status", "Independent or signed?"),
    ] },
    { id: "about", fields: [req("bio", "Artist biography", "textarea"), opt("phone", "Phone", "tel"), opt("secondary_genre", "Secondary genre")] },
    identity(PRIVATE),
    { id: "agreements", fields: [
      agree("artist_agreement", "I accept the Tunevio artist terms in the Terms of Service."),
      agree("rights_ack", "I own or control the rights to the music I upload."),
      agree("royalty_agreement", "I accept how Tunevio shares streaming royalties and revenue."),
    ] },
  ],
  host: [
    { id: "profile", fields: [
      req("display_name", "Host username"), req("hosting_bio", "What do you host? (topic / show)"), req("years_experience", "Hosting experience"),
    ] },
    { id: "about", fields: [
      req("bio", "Biography", "textarea"), opt("demo_link", "Demo or stream link"), opt("availability", "Availability"), opt("phone", "Phone", "tel"),
    ] },
    identity(PRIVATE),
    { id: "agreements", fields: [
      agree("host_agreement", "I accept the Tunevio host terms in the Terms of Service."),
      agree("community_guidelines", "I will follow the Tunevio community guidelines."),
    ] },
  ],
  dj: [
    { id: "profile", fields: [req("display_name", "Display name"), req("stage_name", "DJ / stage name"), req("genre", "Music genres")] },
    { id: "application", fields: [
      req("years_experience", "Years of DJ experience"), req("city", "City / region"), opt("equipment", "Equipment you use"), opt("availability", "Event availability"),
    ] },
    { id: "about", fields: [req("bio", "Biography", "textarea"), opt("phone", "Phone", "tel")] },
    identity(PRIVATE),
    { id: "agreements", fields: [
      agree("dj_agreement", "I accept the Tunevio DJ terms in the Terms of Service."),
      agree("licensing_ack", "I have the rights or licences for the music I play."),
    ] },
  ],
  label: [
    { id: "profile", fields: [
      req("label_name", "Record label name"), req("legal_business_name", "Legal business name"),
      req("business_type", "Business type (e.g. indie label)"), req("roster_size", "Number of artists represented"),
    ] },
    { id: "business", fields: [
      req("business_phone", "Business phone", "tel"), req("business_address", "Business address"),
      req("website", "Website or social media page"), opt("tax_id", "Business tax ID"),
    ] },
    { id: "about", fields: [req("bio", "Business description", "textarea")] },
    identity("Authorized representative — private, reviewed by Tunevio"),
    { id: "agreements", fields: [
      agree("label_agreement", "I accept the Tunevio label terms in the Terms of Service."),
      agree("representation_ack", "I am authorised to represent this label and its artists."),
    ] },
  ],
};

/** Keys that describe the public profile and are not part of the private application. */
const PROFILE_ONLY = new Set(["display_name", "stage_name", "genre", "interests"]);

/** Fields a signed-in member fills in when applying or adding information later. */
export function applicationFields(type: ReviewedAccountType): SignupField[] {
  return SIGNUP_STEPS[type].flatMap((step) => step.fields).filter((field) => !PROFILE_ONLY.has(field.key));
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now() && date.getUTCFullYear() > 1900;
}

/** Returns the first problem with a step's answers, or null when the step is complete. */
export function stepProblem(fields: readonly SignupField[], values: Readonly<Record<string, string>>): string | null {
  for (const field of fields) {
    const value = (values[field.key] ?? "").trim();
    if (field.kind === "check") {
      if (field.required && value !== "yes") return "Please accept every agreement to continue.";
      continue;
    }
    if (field.required && !value) return `${field.label} is required.`;
    if (field.kind === "date" && value && !validDate(value)) return "Enter a valid date of birth.";
  }
  return null;
}

/** Splits signup answers into public profile metadata and the private application. */
export function buildSignupMetadata(type: AccountType, values: Readonly<Record<string, string>>) {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) if (value.trim()) clean[key] = value.trim();
  const application: Record<string, string> = { account_type: type };
  for (const [key, value] of Object.entries(clean)) if (!PROFILE_ONLY.has(key)) application[key] = value;
  const meta: Record<string, unknown> = {
    display_name: clean["display_name"] ?? clean["label_name"] ?? "",
    // Requested role only. The server grants artist access after email confirmation
    // and never grants host, DJ or label access without an administrator.
    role: type === "listener" ? "listener" : type === "host" ? "host" : "artist",
    application,
  };
  if (clean["stage_name"]) meta["stage_name"] = clean["stage_name"];
  if (clean["genre"]) { meta["genre"] = clean["genre"]; application["genres"] = clean["genre"]; }
  if (clean["bio"]) meta["bio"] = clean["bio"];
  if (clean["interests"]) meta["interests"] = clean["interests"].split(",").map((s) => s.trim()).filter(Boolean);
  return meta;
}

export type DisplayStatus =
  | "incomplete_registration" | "email_verification_pending" | "submitted_for_review"
  | "pending_admin_approval" | "approved" | "rejected" | "suspended";

export const STATUS_COPY: Record<DisplayStatus, { label: string; explanation: string }> = {
  incomplete_registration: { label: "Incomplete Registration", explanation: "We need more information before your application can be reviewed." },
  email_verification_pending: { label: "Email Verification Pending", explanation: "Confirm your email address to send your application for review." },
  submitted_for_review: { label: "Submitted for Review", explanation: "Your application is in the queue. You can keep using Tunevio while you wait." },
  pending_admin_approval: { label: "Pending Administrator Approval", explanation: "A Tunevio administrator is reviewing your application now." },
  approved: { label: "Approved", explanation: "Your account is verified and your tools are unlocked." },
  rejected: { label: "Rejected", explanation: "Your application was not approved. You can update your details and apply again." },
  suspended: { label: "Suspended", explanation: "Your professional access is suspended. Contact Tunevio support if you believe this is a mistake." },
};

export function statusCopy(status: string) {
  return STATUS_COPY[status as DisplayStatus] ?? { label: status.replace(/_/g, " "), explanation: "" };
}

const MISSING_LABEL: Record<string, string> = {
  legal_name: "Legal first and last name", country: "Country", profile_photo: "Profile photo or logo", bio: "Biography or description",
  hosting_bio: "What you host", years_experience: "Experience", city: "City / region", host_agreement: "Host terms",
  community_guidelines: "Community guidelines", dj_agreement: "DJ terms", licensing_ack: "Music licensing declaration",
  legal_business_name: "Legal business name", label_name: "Record label name", business_phone: "Business phone",
  business_address: "Business address", website: "Website or social media page", label_agreement: "Label terms",
  representation_ack: "Artist representation authorization",
};
export const missingLabel = (key: string) => MISSING_LABEL[key] ?? key.replace(/_/g, " ");

export const VERIFICATION_BUCKET = "verification-documents";
export const VERIFICATION_MAX_BYTES = 10 * 1024 * 1024;
export const VERIFICATION_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;

/** Storage path inside the applicant's own private folder. */
export function verificationDocumentPath(userId: string, type: string, fileName: string, now = Date.now()) {
  const safe = fileName.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[._]+/, "").slice(-80) || "document";
  return `${userId}/${type}/${now}-${safe}`;
}

export function verificationFileProblem(file: { size: number; type: string }): string | null {
  if (!(VERIFICATION_FILE_TYPES as readonly string[]).includes(file.type)) return "Upload a PDF, JPG, PNG or WebP file.";
  if (file.size <= 0 || file.size > VERIFICATION_MAX_BYTES) return "Files must be 10 MB or smaller.";
  return null;
}
