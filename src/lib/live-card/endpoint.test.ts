import { beforeEach, describe, expect, it, vi } from "vitest";
const fixture = vi.hoisted(() => ({ exists: true, fail: false, render: vi.fn(), meta: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (config: unknown) => config }));
vi.mock("@/lib/artist-meta.functions", () => ({ getArtistMeta: fixture.meta }));
vi.mock("@/lib/live-directory.server", () => ({ readLiveDirectory: async () => [] }));
vi.mock("@/lib/live-card/render.server", () => ({ renderLiveCard: fixture.render }));
import { Route } from "@/routes/api/public/live-card/$id";
const get = (Route as unknown as { server: { handlers: { GET: (input: { request: Request; params: { id: string } }) => Promise<Response> } } }).server.handlers.GET;
const id = "11111111-2222-4333-8444-555555555555";
beforeEach(() => {
  fixture.meta.mockReset().mockResolvedValue({ exists: true, artistId: id, name: "Public name", photo: null, genre: "Music" });
  fixture.render.mockReset().mockResolvedValue(new ArrayBuffer(8));
});
describe("public live-card access boundary", () => {
  it("rejects invalid artist identifiers before reading profiles", async () => {
    expect((await get({ request: new Request("https://tunevio.com/api/public/live-card/bad"), params: { id: "bad" } })).status).toBe(400);
    expect(fixture.meta).not.toHaveBeenCalled();
  });
  it("rejects caller-selected artwork URLs and titles", async () => {
    expect((await get({ request: new Request(`https://tunevio.com/api/public/live-card/${id}?photo=https://private.example`), params: { id } })).status).toBe(400);
    expect(fixture.render).not.toHaveBeenCalled();
  });
  it("does not generate cards for missing profiles", async () => {
    fixture.meta.mockResolvedValue({ exists: false });
    expect((await get({ request: new Request(`https://tunevio.com/api/public/live-card/${id}`), params: { id } })).status).toBe(404);
    expect(fixture.render).not.toHaveBeenCalled();
  });
  it("returns only an image without exposing underlying private profile data", async () => {
    const response = await get({ request: new Request(`https://tunevio.com/api/public/live-card/${id}?v=session`), params: { id } });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect((await response.arrayBuffer()).byteLength).toBe(8);
    expect(fixture.render).toHaveBeenCalledWith({ origin: "https://tunevio.com", name: "Public name", photo: null, genre: "Music", title: "Public name on TUNEVIO", viewers: 0, live: false });
  });
  it("does not cache errors or reveal internal error details", async () => {
    fixture.meta.mockRejectedValue(new Error("private data"));
    const response = await get({ request: new Request(`https://tunevio.com/api/public/live-card/${id}`), params: { id } });
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toContain("private data");
  });
});