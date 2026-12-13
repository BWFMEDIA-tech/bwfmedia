import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  userId: null as string | null, admin: false,
  tracks: [] as { id: string; audio_url: string; status: string }[],
  videos: [] as { storage_path: string; thumbnail_path: string | null }[],
  sign: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (handler: unknown) => handler };
  return { createServerFn: () => chain };
});
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => ({}), getRequestIP: () => null,
  getRequestHeader: (name: string) => name === "authorization" && state.userId ? "Bearer test-session" : null,
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/idempotency", () => ({ createIdempotencyKey: () => "key", runIdempotent: ({ handler }: { handler: () => Promise<unknown> }) => handler() }));
vi.mock("./sign-media.server", () => ({ signApprovedMedia: state.sign }));
vi.mock("../public-db.server", () => ({ createPublicDb: () => ({
  from: () => {
    const chain = {
      eq: () => chain,
      in: async (column: "storage_path" | "thumbnail_path", values: string[]) => ({
        data: state.videos.filter(row => values.includes(row[column] ?? "")), error: null,
      }),
    };
    return { select: () => chain };
  },
}) }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  auth: { getUser: async () => ({ data: { user: state.userId ? { id: state.userId } : null } }) },
  rpc: async (name: string) => ({ data: name === "has_role" ? state.admin : null }),
  from: (table: string) => {
    let rows: unknown[] = table === "play_tracks" ? state.tracks : table === "videos" ? state.videos : [];
    const chain = {
      select: () => chain, insert: () => chain, eq: () => chain, ilike: () => chain, limit: () => chain,
      in: (column: string, values: string[]) => {
        if (table === "videos") rows = state.videos.filter((row) => values.includes(String(row[column as keyof typeof row])));
        return chain;
      },
      then: (done: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(done),
    };
    return chain;
  },
} }));

import { signAudioUrl } from "../signed-audio.functions";
import { signPublicVideoPaths, signVideoPaths } from "../video-sign.functions";
const audio = signAudioUrl as unknown as (input: { data: { url: string } }) => Promise<{ url: string | null }>;
const publicVideo = signPublicVideoPaths as unknown as (input: { data: { paths: string[] } }) => Promise<{ results: Record<string, string | null> }>;
const privateVideo = signVideoPaths as unknown as (input: { data: { paths: string[] }; context: { userId: string; supabase: unknown } }) => Promise<{ results: Record<string, string | null> }>;

beforeEach(() => {
  state.userId = null; state.admin = false; state.tracks = []; state.videos = [];
  state.sign.mockReset().mockImplementation(async ({ references }: { references: string[] }) => Object.fromEntries(references.map((reference) => [reference, `signed:${reference}`])));
});

describe("R2 access through existing media readers", () => {
  it("keeps anonymous published audio available but does not authorize the same legacy key", async () => {
    const reference = "r2://artist-audio/play/artist/song.mp3";
    state.tracks = [{ id: "track", audio_url: reference, status: "completed" }];
    expect((await audio({ data: { url: reference } })).url).toBe(`signed:${reference}`);
    expect((await audio({ data: { url: "play/artist/song.mp3" } })).url).toBeNull();
    expect(state.sign).toHaveBeenCalledTimes(1);
  });
  it("denies a newly signed-in user another artist's unreferenced private audio", async () => {
    state.userId = "new-user";
    expect((await audio({ data: { url: "r2://artist-audio/play/other/draft.mp3" } })).url).toBeNull();
    expect(state.sign).not.toHaveBeenCalled();
  });
  it.each(["owner", "administrator"])("preserves %s audio access", async (caller) => {
    state.userId = caller; state.admin = caller === "administrator";
    const reference = "r2://artist-audio/play/owner/draft.mp3";
    expect((await audio({ data: { url: reference } })).url).toBe(`signed:${reference}`);
  });
  it("returns only the exact video row references to a public caller", async () => {
    const reference = "r2://videos/artist/published.mp4";
    state.videos = [{ storage_path: reference, thumbnail_path: null }];
    const result = await publicVideo({ data: { paths: [reference, "artist/published.mp4", "r2://videos/artist/private.mp4"] } });
    expect(result.results).toEqual({ [reference]: `signed:${reference}`, "artist/published.mp4": null, "r2://videos/artist/private.mp4": null });
  });
  it("does not give owner-folder access to another bucket or traversal path", async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await privateVideo({ data: { paths: ["r2://avatars/owner/private.png", "r2://videos/owner/../secret"] }, context: { userId: "owner", supabase: supabaseAdmin } });
    expect(Object.values(result.results)).toEqual([null, null]);
    expect(state.sign).not.toHaveBeenCalled();
  });
  it("preserves owner video access without promoting another signed-in user", async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const reference = "r2://videos/owner/draft.mp4";
    expect((await privateVideo({ data: { paths: [reference] }, context: { userId: "owner", supabase: supabaseAdmin } })).results[reference]).toBe(`signed:${reference}`);
    expect((await privateVideo({ data: { paths: [reference] }, context: { userId: "new-user", supabase: supabaseAdmin } })).results[reference]).toBeNull();
  });
});