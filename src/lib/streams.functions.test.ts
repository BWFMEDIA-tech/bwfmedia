import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = { id: string; host_id: string; title: string; room_name: string; status: string; created_at: string };
const state = vi.hoisted(() => ({ rows: [] as Row[], writes: [] as Array<{ operation: string; value: Record<string, unknown> }> }));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => undefined }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));

import { getMyActiveStream, startOrResumeStream } from "./streams.functions";

function database() {
  return {
    from: (table: string) => {
      let rows = [...state.rows];
      const chain = {
        select: () => chain,
        eq: (key: keyof Row, value: string) => { rows = rows.filter(row => row[key] === value); return chain; },
        neq: (key: keyof Row, value: string) => { rows = rows.filter(row => row[key] !== value); return chain; },
        not: (key: keyof Row, operator: string, pattern: string) => {
          if (operator !== "like") throw new Error("Unexpected operator");
          rows = rows.filter(row => !row[key].startsWith(pattern.replace(/%$/, "")));
          return chain;
        },
        in: (key: keyof Row, values: string[]) => { rows = rows.filter(row => values.includes(row[key])); return chain; },
        order: () => { rows.sort((a, b) => b.created_at.localeCompare(a.created_at)); return chain; },
        limit: (count: number) => { rows = rows.slice(0, count); return chain; },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        single: async () => ({ data: rows[0] ?? null, error: null }),
        insert: (value: Record<string, unknown>) => {
          state.writes.push({ operation: "insert", value });
          rows = [{ id: "new-stream", host_id: String(value["host_id"]), title: String(value["title"]), room_name: String(value["room_name"]), status: String(value["status"]), created_at: "2026-12-20" }];
          return chain;
        },
        update: (value: Record<string, unknown>) => { state.writes.push({ operation: "update", value }); return chain; },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: table === "user_roles" ? [{ role: "artist" }] : rows, error: null }).then(resolve),
      };
      return chain;
    },
  };
}

const context = () => ({ userId: "owner", supabase: database() });
const resume = getMyActiveStream as unknown as (input: { context: ReturnType<typeof context> }) => Promise<Row | null>;
const start = startOrResumeStream as unknown as (input: { context: ReturnType<typeof context>; data: { title: string } }) => Promise<{ id: string; title: string; room_name: string }>;
const library: Row = { id: "library", host_id: "owner", title: "__profile_library__", room_name: "profile-library-owner", status: "idle", created_at: "2026-12-20" };
const live: Row = { id: "broadcast", host_id: "owner", title: "My music review", room_name: "my-music-review", status: "live", created_at: "2026-12-19" };

beforeEach(() => { state.rows = []; state.writes = []; });

describe("profile libraries are not broadcasts", () => {
  it.each(["idle", "live"])("does not resume a %s internal library", async status => {
    state.rows = [{ ...library, status }];
    expect(await resume({ context: context() })).toBeNull();
    expect(state.writes).toEqual([]);
  });
  it("keeps a renamed internal library out of broadcast resumption", async () => {
    state.rows = [{ ...library, title: "A changed title" }];
    expect(await resume({ context: context() })).toBeNull();
  });
  it("resumes the real broadcast even when the library is newer", async () => {
    state.rows = [library, live];
    expect((await resume({ context: context() }))?.id).toBe("broadcast");
  });
  it.each(["idle", "live"])("starts a separate broadcast without updating the %s library", async status => {
    state.rows = [{ ...library, status }];
    const result = await start({ context: context(), data: { title: "My live show" } });
    expect(result.id).toBe("new-stream");
    expect(result.room_name).not.toContain("profile-library");
    expect(state.writes).toEqual([{ operation: "insert", value: expect.objectContaining({ host_id: "owner", title: "My live show", status: "live" }) }]);
  });
  it("retains the owner's existing real live broadcast", async () => {
    state.rows = [library, live];
    expect((await start({ context: context(), data: { title: "My music review" } })).id).toBe("broadcast");
    expect(state.writes).toEqual([]);
  });
  it("does not resume another artist's broadcast", async () => {
    state.rows = [{ ...live, host_id: "other-owner" }];
    expect(await resume({ context: context() })).toBeNull();
  });
});