import { describe, expect, it, vi } from "vitest";
import { isStagePublishingPending, mayRequestStagePublishing, requestStagePublishing } from "./stage-publishing";

const room = (identity = "member", canPublish = false) => ({ name: "room-1", localParticipant: { identity, permissions: { canPublish } } });
const fast = { retryMs: 1, settleMs: 300 };

describe("speaking rights are granted after joining, never by the pass", () => {
  it("a removed speaker who rejoins stays a listener", async () => {
    const r = room();
    const request = vi.fn(async () => ({ canPublish: false, applied: false }));
    await expect(requestStagePublishing(r, request, fast)).resolves.toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
    expect(isStagePublishingPending(r)).toBe(false);
  });
  it("a current speaker gets speaking rights once the room applies them", async () => {
    const r = room();
    const request = vi.fn(async () => { setTimeout(() => { r.localParticipant.permissions.canPublish = true; }, 20); return { canPublish: true, applied: true }; });
    const result = requestStagePublishing(r, request, fast);
    expect(isStagePublishingPending(r)).toBe(true);
    await expect(result).resolves.toBe(true);
  });
  it("retries while the room has not registered the person yet", async () => {
    const r = room();
    const request = vi.fn()
      .mockResolvedValueOnce({ canPublish: true, applied: false })
      .mockImplementationOnce(async () => { r.localParticipant.permissions.canPublish = true; return { canPublish: true, applied: true }; });
    await expect(requestStagePublishing(r, request, fast)).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("sends one request when two screens ask at the same time", async () => {
    const r = room();
    const request = vi.fn(async () => ({ canPublish: false, applied: false }));
    await Promise.all([requestStagePublishing(r, request, fast), requestStagePublishing(r, request, fast)]);
    expect(request).toHaveBeenCalledTimes(1);
  });
  it("guests and preview viewers never ask", async () => {
    const request = vi.fn();
    await expect(requestStagePublishing(room("guest_abc"), request, fast)).resolves.toBe(false);
    expect(request).not.toHaveBeenCalled();
    expect(mayRequestStagePublishing("preview_x")).toBe(false);
    expect(mayRequestStagePublishing(undefined)).toBe(false);
  });
});
