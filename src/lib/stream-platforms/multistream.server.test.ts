import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  list: vi.fn(),
  updates: [] as Array<{ id: string; values: Record<string, unknown> }>,
  destinations: [] as Array<Record<string, unknown>>,
  credentials: [] as Array<Record<string, unknown>>,
}));

vi.mock("livekit-server-sdk", () => ({
  EgressClient: class {
    startRoomCompositeEgress = mocks.start;
    stopEgress = mocks.stop;
    listEgress = mocks.list;
  },
  EncodingOptionsPreset: { H264_720P_30: 0, PORTRAIT_H264_720P_30: 4 },
  StreamProtocol: { RTMP: 1 },
  StreamOutput: class {
    urls: string[];
    constructor(public value: { urls: string[] }) {
      this.urls = value.urls;
    }
  },
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      if (table === "stream_platform_connections") {
        return {
          select: () => ({
            eq: () => ({
              in: () => Promise.resolve({
                data: [
                  { id: "connection-instagram", platform: "instagram" },
                  { id: "connection-kick", platform: "kick" },
                  { id: "connection-x", platform: "x" },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "stream_platform_credentials") {
        return { select: () => ({ in: () => Promise.resolve({ data: mocks.credentials, error: null }) }) };
      }
      if (table !== "stream_destinations") throw new Error("Unexpected table");
      return {
        upsert: () => Promise.resolve({ error: null }),
        select: () => ({
          eq: () => ({
            eq: () => ({ in: () => Promise.resolve({ data: mocks.destinations, error: null }) }),
            not: () => ({ in: () => Promise.resolve({ data: [], error: null }) }),
          }),
        }),
        update: (values: Record<string, unknown>) => ({
          eq: (column: string, id: string) => {
            expect(column).toBe("id");
            mocks.updates.push({ id, values });
            return Promise.resolve({ error: null });
          },
        }),
      };
    },
  },
}));

import { startStreamDestinations } from "./multistream.server";

const destination = (platform: string) => ({
  id: `destination-${platform}`,
  platform,
  status: "pending",
  error_message: null,
  egress_id: null,
  started_at: null,
});

beforeEach(() => {
  process.env["LIVEKIT_API_KEY"] = "test-key";
  process.env["LIVEKIT_API_SECRET"] = "test-secret";
  process.env["LIVEKIT_URL"] = "wss://test.invalid";
  mocks.start.mockReset();
  mocks.stop.mockReset();
  mocks.list.mockReset();
  mocks.updates.length = 0;
  mocks.destinations = [destination("instagram"), destination("kick"), destination("x")];
  mocks.credentials = [
    { connection_id: "connection-instagram", rtmp_url: "rtmps://live-upload.instagram.com:443/rtmp/", rtmp_key: "ig-private" },
    { connection_id: "connection-kick", rtmp_url: "rtmps://fa723fc1b171.global-contribute.live-video.net:443/app/", rtmp_key: "kick-private" },
    { connection_id: "connection-x", rtmp_url: "rtmps://ingest.pscp.tv:443/x/", rtmp_key: "x-private" },
  ];
});

describe("independent media outputs", () => {
  it("keeps starting other destinations when X rejects its output", async () => {
    mocks.start.mockImplementation((_room: string, output: { urls: string[] }) => {
      if (output.urls[0]?.includes("pscp.tv")) return Promise.reject(new Error("rejected private key"));
      return Promise.resolve({ egressId: `egress-${output.urls[0]?.includes("instagram") ? "instagram" : "kick"}`, status: 0 });
    });

    await expect(startStreamDestinations({
      streamId: "00000000-0000-4000-8000-000000000100",
      userId: "00000000-0000-4000-8000-000000000001",
      roomName: "artist-live",
      platforms: ["instagram", "kick", "x"],
    })).resolves.toBeUndefined();

    expect(mocks.start).toHaveBeenCalledTimes(3);
    const xUpdate = mocks.updates.find((update) => update.id === "destination-x");
    expect(xUpdate?.values["status"]).toBe("failed");
    expect(xUpdate?.values["error_message"]).toContain("Tunevio is still live");
    expect(xUpdate?.values["error_message"]).not.toContain("x-private");
    for (const platform of ["instagram", "kick"]) {
      const update = mocks.updates.find((candidate) => candidate.id === `destination-${platform}`);
      expect(update?.values["status"]).toBe("pending");
      expect(update?.values["egress_id"]).toBe(`egress-${platform}`);
    }
  });

  it("marks missing fresh credentials as a platform-only failure", async () => {
    mocks.credentials = mocks.credentials.filter((credential) => credential.connection_id !== "connection-instagram");
    mocks.start.mockResolvedValue({ egressId: "egress-other", status: 0 });
    await startStreamDestinations({
      streamId: "00000000-0000-4000-8000-000000000100",
      userId: "00000000-0000-4000-8000-000000000001",
      roomName: "artist-live",
      platforms: ["instagram", "kick", "x"],
    });
    expect(mocks.start).toHaveBeenCalledTimes(2);
    const instagram = mocks.updates.find((update) => update.id === "destination-instagram");
    expect(instagram?.values["status"]).toBe("failed");
    expect(instagram?.values["error_message"]).toContain("fresh RTMP URL and stream key");
  });
});
