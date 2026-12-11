import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (fn: unknown) => fn,
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

import { startBroadcast } from "./broadcasts.functions";
import { setStageStatus } from "./stage-rooms.functions";

type Handler = (input: {
  data: { id: string; status: "live" };
  context: { userId: string; supabase: unknown };
}) => Promise<{ ok: boolean }>;

function mockDatabase(message: string | null, found = true) {
  const result = { error: message ? { message } : null, data: found ? { id: "owned-session" } : null };
  const eq = vi.fn();
  const chain = {
    update: vi.fn(() => chain),
    eq: eq.mockImplementation(() => chain),
    select: vi.fn(() => chain),
    maybeSingle: vi.fn(async () => result),
    then: (resolve: (value: typeof result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return { supabase: { from: vi.fn(() => chain) }, eq, update: chain.update };
}

describe.each([
  { name: "broadcast start", handler: startBroadcast, detail: "broadcasts.stream_status ended -> live rejected by broadcasts_enforce_lifecycle" },
  { name: "stage status", handler: setStageStatus, detail: "stage_rooms.status ended -> live rejected by stage lifecycle trigger" },
])("$name error privacy", ({ handler, detail }) => {
  const run = handler as unknown as Handler;
  it("hides internal lifecycle failure details from the caller", async () => {
    const db = mockDatabase(detail);
    let failure: unknown;
    try {
      await run({ data: { id: "owned-session", status: "live" }, context: { userId: "owner", supabase: db.supabase } });
    } catch (error) { failure = error; }
    expect(failure).toBeInstanceOf(Error);
    if (!(failure instanceof Error)) throw new Error("Expected a safe failure");
    expect(failure.message).not.toContain(detail);
    expect(failure.message).not.toMatch(/broadcasts|stage_rooms|trigger|stream_status/);
  });
  it("hides other database error messages too", async () => {
    const db = mockDatabase("permission denied for table private_internal_table");
    await expect(run({ data: { id: "owned-session", status: "live" }, context: { userId: "owner", supabase: db.supabase } }))
      .rejects.toThrow(/^Could not /);
  });
  it("preserves successful owner updates and owner-scoped writes", async () => {
    const db = mockDatabase(null);
    await expect(run({ data: { id: "owned-session", status: "live" }, context: { userId: "owner", supabase: db.supabase } }))
      .resolves.toEqual({ ok: true });
    expect(db.eq).toHaveBeenCalledWith("id", "owned-session");
    expect(db.eq).toHaveBeenCalledWith("host_id", "owner");
    expect(db.update).toHaveBeenCalledOnce();
  });
});

it("preserves stage status denial when no owned row is accessible", async () => {
  const db = mockDatabase(null, false);
  await expect((setStageStatus as unknown as Handler)({
    data: { id: "someone-elses-stage", status: "live" },
    context: { userId: "new-user", supabase: db.supabase },
  })).rejects.toThrow("Only the stage owner can change its status");
});