import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("./upload.functions", () => ({ prepareR2Upload: vi.fn(), finishR2Upload: vi.fn() }));
import { putR2File } from "./upload-client";

afterEach(() => vi.unstubAllGlobals());

function fakeRequest(mode: "success" | "error" | "timeout" | "http-failure") {
  const requests: FakeXHR[] = [];
  class FakeXHR {
    status = mode === "http-failure" ? 403 : 200;
    timeout = 0;
    upload: { onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
    onload?: () => void; onerror?: () => void; ontimeout?: () => void; onabort?: () => void;
    open = vi.fn(); setRequestHeader = vi.fn();
    send = vi.fn((_file: Blob) => {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 2, total: 4 });
      if (mode === "error") this.onerror?.();
      else if (mode === "timeout") this.ontimeout?.();
      else this.onload?.();
    });
    constructor() { requests.push(this); }
  }
  vi.stubGlobal("XMLHttpRequest", FakeXHR);
  return requests;
}

describe("direct R2 upload transport", () => {
  it("sends bytes with PUT and both immutable signed headers to the supplied R2 URL", async () => {
    const requests = fakeRequest("success");
    const file = new Blob(["file"], { type: "image/png" });
    const progress = vi.fn();
    await putR2File(file, "https://storage.example.test/signed", { "Content-Type": "image/png", "If-None-Match": "*" }, progress);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.open).toHaveBeenCalledWith("PUT", "https://storage.example.test/signed");
    expect(requests[0]?.setRequestHeader).toHaveBeenCalledWith("If-None-Match", "*");
    expect(requests[0]?.setRequestHeader).toHaveBeenCalledWith("Content-Type", "image/png");
    expect(requests[0]?.send).toHaveBeenCalledWith(file);
    expect(progress).toHaveBeenCalledWith(48);
  });
  it.each(["error", "timeout", "http-failure"] as const)("reports %s without starting a fallback upload", async (mode) => {
    const requests = fakeRequest(mode);
    await expect(putR2File(new Blob(["file"]), "https://storage.example.test/signed", {})).rejects.toThrow(/Upload|upload/);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.send).toHaveBeenCalledTimes(1);
  });
});