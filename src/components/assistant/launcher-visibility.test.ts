import { describe, expect, it } from "vitest";
import { showAssistantLauncher } from "./launcher-visibility";

describe("floating assistant placement", () => {
  it("never appears on the public landing page", () => {
    expect(showAssistantLauncher("/")).toBe(false);
  });
  it.each(["/home", "/discover", "/settings"])("remains available inside the app on %s", (path) => {
    expect(showAssistantLauncher(path)).toBe(true);
  });
  it.each(["/login", "/signup", "/forgot-password", "/reset-password", "/help", "/go-live", "/messages", "/artist/example", "/store/checkout/example"])("preserves existing exclusion on %s", (path) => {
    expect(showAssistantLauncher(path)).toBe(false);
  });
});