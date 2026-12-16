import { beforeEach, describe, expect, it } from "vitest";
import { clearSignedLinks, reuseSignedLink, saveSignedLink, signedLinkKey } from "./signed-link-cache.server";

const DAY = 60 * 60 * 24;

describe("signed picture link reuse", () => {
  beforeEach(() => clearSignedLinks());

  it("hands out the same link while more than half its lifetime remains", () => {
    const key = signedLinkKey("owner/avatar.jpeg", "1", 480);
    saveSignedLink(key, "link-a", DAY, 0);
    expect(reuseSignedLink(key, DAY, (DAY * 1000) / 2)?.url).toBe("link-a");
  });

  it("stops reusing a link once less than half its lifetime remains", () => {
    const key = signedLinkKey("owner/avatar.jpeg", "1", 480);
    saveSignedLink(key, "link-a", DAY, 0);
    expect(reuseSignedLink(key, DAY, (DAY * 1000) / 2 + 1)).toBeNull();
  });

  it("never reuses a link for a replaced photo or a different size", () => {
    saveSignedLink(signedLinkKey("owner/avatar.jpeg", "1", 480), "link-a", DAY, 0);
    expect(reuseSignedLink(signedLinkKey("owner/avatar.jpeg", "2", 480), DAY, 0)).toBeNull();
    expect(reuseSignedLink(signedLinkKey("owner/avatar.jpeg", "1", 160), DAY, 0)).toBeNull();
  });
});
