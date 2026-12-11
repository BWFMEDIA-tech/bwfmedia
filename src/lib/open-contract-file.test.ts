import { afterEach, describe, expect, it, vi } from "vitest";
import { openContractFile } from "./open-contract-file";

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const tab = { opener: {}, closed: false, location: { replace: vi.fn() }, close: vi.fn() };
  const open = vi.fn(() => tab);
  vi.stubGlobal("window", { open });
  return { tab, open };
}

describe("private contract opening", () => {
  it("reserves an isolated tab before awaiting authorization", async () => {
    const { tab, open } = setup();
    const getUrl = vi.fn(async () => {
      expect(open).toHaveBeenCalledWith("about:blank", "_blank");
      expect(tab.opener).toBeNull();
      expect(tab.location.replace).not.toHaveBeenCalled();
      return { url: "https://files.example.test/private-contract?token=temporary" };
    });
    await openContractFile(getUrl);
    expect(tab.location.replace).toHaveBeenCalledWith("https://files.example.test/private-contract?token=temporary");
  });
  it("closes the reserved tab when authorization fails", async () => {
    const { tab } = setup();
    await expect(openContractFile(async () => { throw new Error("Forbidden"); })).rejects.toThrow("Forbidden");
    expect(tab.close).toHaveBeenCalledOnce();
    expect(tab.location.replace).not.toHaveBeenCalled();
  });
  it("does not request a private link when pop-ups are blocked", async () => {
    vi.stubGlobal("window", { open: vi.fn(() => null) });
    const getUrl = vi.fn();
    await expect(openContractFile(getUrl)).rejects.toThrow("Allow pop-ups");
    expect(getUrl).not.toHaveBeenCalled();
  });
  it("rejects unsafe destinations and closes the tab", async () => {
    const { tab } = setup();
    await expect(openContractFile(async () => ({ url: "javascript:alert(1)" }))).rejects.toThrow("securely");
    expect(tab.close).toHaveBeenCalledOnce();
    expect(tab.location.replace).not.toHaveBeenCalled();
  });
});