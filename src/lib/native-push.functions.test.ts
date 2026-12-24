import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const device = { maybeSingle: vi.fn() };
  const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: device.maybeSingle };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  const userDb = { from: vi.fn(() => query), rpc: vi.fn() };
  const notification = { insert: vi.fn(), select: vi.fn(), single: vi.fn() };
  notification.insert.mockReturnValue(notification);
  notification.select.mockReturnValue(notification);
  const adminDb = { rpc: vi.fn(), from: vi.fn(() => notification) };
  return { userDb, adminDb, device, notification, deliver: vi.fn(), configured: vi.fn() };
});
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validator = (input: unknown) => input;
  const builder = {
    middleware: () => builder,
    inputValidator: (fn: typeof validator) => { validator = fn; return builder; },
    handler: (fn: (input: unknown) => unknown) => (options: { data: unknown }) => fn({ data: validator(options.data), context: { supabase: mocks.userDb, userId: "member-id" } }),
  };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks.adminDb }));
vi.mock("./native-push.server", () => ({ apnsConfig: mocks.configured, deliverNativeInboxPush: mocks.deliver }));
import { sendNativePushTest } from "./native-push.functions";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.device.maybeSingle.mockResolvedValue({ data: { id: "device-id" } });
  mocks.configured.mockReturnValue({});
  mocks.adminDb.rpc.mockResolvedValue({ data: [{ allowed: true }], error: null });
  mocks.notification.single.mockResolvedValue({ data: { id: "notification-id" }, error: null });
  mocks.deliver.mockResolvedValue({ accepted: 1, failed: 0, queued: 0, configured: true });
});
describe("native notification test authorization", () => {
  it("checks the service-only rate limit through the server after verifying the owned device", async () => {
    const result = await sendNativePushTest({ data: { token: "ab".repeat(32) } });
    expect(result.accepted).toBe(1);
    expect(mocks.adminDb.rpc).toHaveBeenCalledWith("check_rate_limit", { _bucket_key: "member-id", _action: "push_test", _max_hits: 3, _window_secs: 3600 });
    expect(mocks.userDb.rpc).not.toHaveBeenCalled();
    expect(mocks.notification.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "member-id", type: "push_test" }));
    expect(mocks.deliver).toHaveBeenCalledWith("notification-id");
  });
  it("does not create or send a test for an unowned device", async () => {
    mocks.device.maybeSingle.mockResolvedValue({ data: null });
    await expect(sendNativePushTest({ data: { token: "ab".repeat(32) } })).rejects.toThrow("Enable notifications");
    expect(mocks.adminDb.rpc).not.toHaveBeenCalled();
    expect(mocks.notification.insert).not.toHaveBeenCalled();
    expect(mocks.deliver).not.toHaveBeenCalled();
  });
  it("does not create a test after the service rejects the limit", async () => {
    mocks.adminDb.rpc.mockResolvedValue({ data: [{ allowed: false }], error: null });
    await expect(sendNativePushTest({ data: { token: "ab".repeat(32) } })).rejects.toThrow("Please wait");
    expect(mocks.notification.insert).not.toHaveBeenCalled();
  });
});