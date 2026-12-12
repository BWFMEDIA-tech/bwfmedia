import { describe, expect, it } from "vitest";
import { isAppHost } from "./app-host";

describe("isAppHost", () => {
  it("treats app.tunevio.com as the music app", () => expect(isAppHost("app.tunevio.com")).toBe(true));
  it("keeps tunevio.com on the landing page", () => expect(isAppHost("tunevio.com")).toBe(false));
  it("keeps www.tunevio.com on the landing page", () => expect(isAppHost("www.tunevio.com")).toBe(false));
});
