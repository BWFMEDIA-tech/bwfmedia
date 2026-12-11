import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rows: {} as Record<string, { data: { id: string }[]; error: unknown }>, rpc: vi.fn(), remove: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => {
    const chain = { select: () => chain, or: () => chain, eq: () => chain, limit: () => Promise.resolve(mocks.rows[table] ?? { data: [], error: null }) };
    return chain;
  }, rpc: mocks.rpc, auth: { admin: { deleteUser: mocks.remove } },
} }));
import { deleteAccountById } from "./account-deletion.server";

beforeEach(() => { mocks.rows = {}; vi.clearAllMocks(); });
it.each(["digital_music_purchases", "digital_music_earnings"])("protects %s until the retention process supports it", async (table) => {
  mocks.rows[table] = { data: [{ id: "financial-row" }], error: null };
  const result = await deleteAccountById("a01301ed-7841-4f81-b5bc-30dca6b863f1");
  expect(result).toEqual({ error: "Account cleanup needs financial-retention review for music purchases or earnings before deletion. No changes were made." });
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});
it("protects permanent-media files before deleting their owner", async () => {
  mocks.rows['r2_media_uploads'] = { data: [{ id: "media-row" }], error: null };
  expect(await deleteAccountById("a01301ed-7841-4f81-b5bc-30dca6b863f1")).toEqual({ error: "Account cleanup needs permanent-media review before deletion. No changes were made." });
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("fails closed when readiness checks fail", async () => {
  mocks.rows['digital_music_purchases'] = { data: [], error: { message: "internal" } };
  expect(await deleteAccountById("a01301ed-7841-4f81-b5bc-30dca6b863f1")).toEqual({ error: "Account cleanup checks are unavailable. The account has not been deleted." });
  expect(mocks.remove).not.toHaveBeenCalled();
});