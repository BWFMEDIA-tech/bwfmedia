import { beforeEach, describe, expect, it, vi } from "vitest";
import { purchasedAudioReference } from "./pwyw-audio";

const state = vi.hoisted(() => ({ purchases: [] as any[], tracks: [] as any[], sign: vi.fn(), r2Sign: vi.fn() }));
vi.mock("./storage/r2.server", () => ({
  r2ConfigFromEnvironment: () => ({}),
  R2Storage: class { signAuthorizedRead = state.r2Sign; },
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn }; return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
function database(table: string) {
  let rows = table === "digital_music_purchases" ? [...state.purchases] : [...state.tracks];
  const chain = {
    select: () => chain, order: () => chain, limit: () => chain,
    eq: (key: string, value: unknown) => { rows = rows.filter(row => row[key] === value); return chain; },
    in: (key: string, values: unknown[]) => { rows = rows.filter(row => values.includes(row[key])); return chain; },
    maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
    then: (fn: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(fn),
  }; return chain;
}
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: (table: string) => database(table), storage: { from: () => ({ createSignedUrl: state.sign }) },
} }));
import { createPwywDownload, listMyPwywPurchases } from "./pwyw.functions";
const context = { userId: "buyer", supabase: { from: database } };
const download = createPwywDownload as unknown as (args: { data: { purchaseId: string; trackId: string }; context: typeof context }) => Promise<{ url: string }>;
const history = listMyPwywPurchases as unknown as (args: { context: typeof context }) => Promise<any[]>;
beforeEach(() => {
  state.purchases = [{ id: "purchase", buyer_user_id: "buyer", artist_user_id: "seller", status: "paid", track_ids: ["track"] }];
  state.tracks = [{ id: "track", artist_user_id: "seller", title: "Song", audio_url: "play/seller/song.mp3" }];
  state.sign.mockReset().mockResolvedValue({ data: { signedUrl: "secure-link" }, error: null });
  state.r2Sign.mockReset().mockResolvedValue("r2-secure-link");
});
describe("purchased audio ownership", () => {
  it("preserves owner-bound legacy and R2 identities", () => {
    expect(purchasedAudioReference("play/seller/song.mp3", "seller", "seller")).toBe("play/seller/song.mp3");
    expect(purchasedAudioReference("r2://artist-audio/play/seller/song.mp3", "seller", "seller")).toBe("r2://artist-audio/play/seller/song.mp3");
    expect(purchasedAudioReference("https://old.test/storage/v1/object/sign/artist-audio/play/seller/song.mp3?token=old", "seller", "seller")).toBe("play/seller/song.mp3");
  });
  it.each(["play/victim/private.mp3", "play/seller-other/song.mp3", "play/seller/../victim/song.mp3", "play/seller/%2e%2e/song.mp3", "r2://videos/play/seller/song.mp3", "https://foreign.test/song.mp3"])("blocks private-path substitution %s in both handlers", async (value) => {
    const track = state.tracks[0]; if (!track) throw new Error("Missing fixture"); track.audio_url = value;
    await expect(download({ data: { purchaseId: "purchase", trackId: "track" }, context })).rejects.toThrow("no longer available");
    const rows = await history({ context });
    expect(rows[0]?.tracks[0]?.audioUrl).toBeNull();
    expect(state.sign).not.toHaveBeenCalled();
  });
  it("preserves valid paid playback and downloadable filenames", async () => {
    expect(await download({ data: { purchaseId: "purchase", trackId: "track" }, context })).toEqual({ url: "secure-link" });
    expect(state.sign).toHaveBeenCalledWith("play/seller/song.mp3", 300, { download: "Song.mp3" });
    expect((await history({ context }))[0]?.tracks[0]?.audioUrl).toBe("secure-link");
  });
  it("signs valid R2 purchases through their original provider", async () => {
    const track = state.tracks[0]; if (!track) throw new Error("Missing fixture");
    track.audio_url = "r2://artist-audio/play/seller/song.mp3";
    expect(await download({ data: { purchaseId: "purchase", trackId: "track" }, context })).toEqual({ url: "r2-secure-link" });
    expect((await history({ context }))[0]?.tracks[0]?.audioUrl).toBe("r2-secure-link");
    expect(state.r2Sign).toHaveBeenCalledWith({ bucket: "artist-audio", path: "play/seller/song.mp3" }, 300);
    expect(state.sign).not.toHaveBeenCalled();
  });
  it.each(["pending", "refunded", "chargeback"])("does not sign %s purchases", async (status) => {
    const purchase = state.purchases[0]; if (!purchase) throw new Error("Missing fixture"); purchase.status = status;
    await expect(download({ data: { purchaseId: "purchase", trackId: "track" }, context })).rejects.toThrow("does not include");
    expect((await history({ context }))[0]?.tracks).toEqual([]);
    expect(state.sign).not.toHaveBeenCalled();
  });
  it("denies a different buyer and a substituted track owner", async () => {
    const purchase = state.purchases[0]; const track = state.tracks[0];
    if (!purchase || !track) throw new Error("Missing fixture");
    purchase.buyer_user_id = "other";
    await expect(download({ data: { purchaseId: "purchase", trackId: "track" }, context })).rejects.toThrow("does not include");
    expect(await history({ context })).toEqual([]);
    purchase.buyer_user_id = "buyer"; track.artist_user_id = "victim";
    await expect(download({ data: { purchaseId: "purchase", trackId: "track" }, context })).rejects.toThrow("no longer available");
    expect((await history({ context }))[0]?.tracks).toEqual([]);
    expect(state.sign).not.toHaveBeenCalled();
  });
});