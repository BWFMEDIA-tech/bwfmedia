import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn(), insert: vi.fn(), cleanup: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc: mocks.rpc, auth: { admin: { getUserById: mocks.getUser } }, from: () => ({ insert: mocks.insert }),
} }));
vi.mock("./account-deletion.server", () => ({ deleteAccountById: mocks.cleanup }));
import { deleteManagedAccount } from "./admin-account-deletion.server";

describe("admin account deletion", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "target" } }, error: null });
    mocks.insert.mockResolvedValue({ error: null });
    mocks.cleanup.mockResolvedValue({ deleted: true, retainUntil: "2033-12-08T00:00:00Z" });
  });
  it("denies non-admins before accessing the target or cleanup", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    await expect(deleteManagedAccount("member", "target")).rejects.toThrow("Admin access required");
    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.cleanup).not.toHaveBeenCalled();
  });
  it("fails closed on authorization errors", async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: { message: "failure" } });
    await expect(deleteManagedAccount("admin", "target")).rejects.toThrow("Admin access required");
    expect(mocks.cleanup).not.toHaveBeenCalled();
  });
  it("blocks administrators deleting themselves from management", async () => {
    await expect(deleteManagedAccount("admin", "admin")).rejects.toThrow("Account Settings");
    expect(mocks.cleanup).not.toHaveBeenCalled();
  });
  it("requires an existing target", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(deleteManagedAccount("admin", "missing")).rejects.toThrow("Account not found");
    expect(mocks.cleanup).not.toHaveBeenCalled();
  });
  it("does not delete without a durable audit record", async () => {
    mocks.insert.mockResolvedValue({ error: { message: "failure" } });
    await expect(deleteManagedAccount("admin", "target")).rejects.toThrow("Could not record deletion");
    expect(mocks.cleanup).not.toHaveBeenCalled();
  });
  it("reuses financial-retaining cleanup and audits the verified target", async () => {
    await expect(deleteManagedAccount("admin", "target")).resolves.toEqual({ deleted: true, retainUntil: "2033-12-08T00:00:00Z" });
    expect(mocks.cleanup).toHaveBeenCalledWith("target");
    expect(mocks.insert).toHaveBeenNthCalledWith(1, expect.objectContaining({ actor_id: "admin", target_id: "target", metadata: { financial_retention_years: 7 } }));
    expect(mocks.insert).toHaveBeenNthCalledWith(2, expect.objectContaining({ action: "account.delete.completed" }));
  });
  it("reports cleanup failures without claiming deletion", async () => {
    mocks.cleanup.mockResolvedValue({ error: "Cleanup needs retry" });
    await expect(deleteManagedAccount("admin", "target")).resolves.toEqual({ error: "Cleanup needs retry" });
    expect(mocks.insert).toHaveBeenNthCalledWith(2, expect.objectContaining({ action: "account.delete.failed" }));
  });
});