import { describe, expect, it } from "vitest";
import {
  SIGNUP_STEPS, applicationFields, buildSignupMetadata, needsAdminApproval, stepProblem,
  verificationDocumentPath, verificationFileProblem, type AccountType,
} from "./account-verification";

const all = (type: AccountType) => SIGNUP_STEPS[type].flatMap((s) => s.fields);
const keys = (type: AccountType) => all(type).filter((f) => f.required).map((f) => f.key);

describe("role-specific signup requirements", () => {
  it("only hosts, DJs and record labels wait for an administrator", () => {
    expect((["listener", "artist", "dj", "host", "label"] as const).filter(needsAdminApproval)).toEqual(["dj", "host", "label"]);
  });
  it("listeners give legal name, username and date of birth", () => {
    expect(keys("listener")).toEqual(["display_name", "legal_first_name", "legal_last_name", "date_of_birth"]);
  });
  it("artists give stage name, biography, genre, country and three agreements", () => {
    expect(keys("artist")).toEqual(expect.arrayContaining(["stage_name", "bio", "genre", "country", "legal_first_name", "artist_agreement", "rights_ack", "royalty_agreement"]));
  });
  it("hosts give experience, biography and accept host terms and community guidelines", () => {
    expect(keys("host")).toEqual(expect.arrayContaining(["hosting_bio", "years_experience", "bio", "country", "host_agreement", "community_guidelines"]));
  });
  it("DJs give stage name, genres, location and a licensing declaration", () => {
    expect(keys("dj")).toEqual(expect.arrayContaining(["stage_name", "genre", "city", "bio", "dj_agreement", "licensing_ack"]));
  });
  it("labels give business identity, contact details and representation authorization", () => {
    expect(keys("label")).toEqual(expect.arrayContaining(["legal_business_name", "label_name", "business_phone", "business_address", "website", "bio", "label_agreement", "representation_ack"]));
  });
  it("blocks a step with a missing required answer or unaccepted agreement", () => {
    expect(stepProblem(all("host"), {})).toContain("required");
    const filled = Object.fromEntries(all("host").filter((f) => f.kind !== "check").map((f) => [f.key, f.kind === "date" ? "1990-05-01" : "x"]));
    expect(stepProblem(all("host"), filled)).toContain("agreement");
    expect(stepProblem(all("host"), { ...filled, host_agreement: "yes", community_guidelines: "yes" })).toBeNull();
  });
  it("rejects impossible or future birth dates", () => {
    const fields = SIGNUP_STEPS.listener[1]!.fields;
    const base = { legal_first_name: "A", legal_last_name: "B" };
    expect(stepProblem(fields, { ...base, date_of_birth: "2999-01-01" })).toContain("date of birth");
    expect(stepProblem(fields, { ...base, date_of_birth: "1995-02-10" })).toBeNull();
  });
  it("never asks for admin or moderator access in signup data", () => {
    for (const type of ["listener", "artist", "dj", "host", "label"] as const) {
      const meta = buildSignupMetadata(type, { display_name: "Name", label_name: "Label", role: "admin" });
      expect(["listener", "artist", "host"]).toContain(meta["role"]);
      expect((meta["application"] as Record<string, string>)["account_type"]).toBe(type);
    }
  });
  it("keeps public profile answers out of the private application", () => {
    const meta = buildSignupMetadata("dj", { display_name: "DJ Nova", stage_name: "Nova", genre: "House", city: "Austin" });
    expect(meta["application"]).toEqual({ account_type: "dj", city: "Austin", genres: "House" });
    expect(applicationFields("dj").map((f) => f.key)).not.toContain("display_name");
  });
});

describe("verification documents", () => {
  it("stores files inside the applicant's own folder", () => {
    expect(verificationDocumentPath("user-1", "label", "../../other/Tax ID.pdf", 5)).toBe("user-1/label/5-other_Tax_ID.pdf");
  });
  it("accepts PDFs and images up to 10 MB only", () => {
    expect(verificationFileProblem({ size: 1024, type: "application/pdf" })).toBeNull();
    expect(verificationFileProblem({ size: 10 * 1024 * 1024 + 1, type: "application/pdf" })).toContain("10 MB");
    expect(verificationFileProblem({ size: 1024, type: "text/html" })).toContain("PDF");
  });
});
