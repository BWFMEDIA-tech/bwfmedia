import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { saveMicDropSchedule } from "./mic-drop.functions";

type Event = { id: string; title: string; starts_at: string; location: string; status: string; mic_drop_booking_enabled: boolean };
type Handler = (input: { data: { eventId?: string; title: string; centralDateTime: string; location: string }; context: { userId: string; supabase: unknown } }) => Promise<unknown>;
const save = saveMicDropSchedule as unknown as Handler;
const from = vi.fn();
const rpc = vi.fn();
const context = { userId: "admin", supabase: { from, rpc } };
const data = { eventId: "existing", title: "Corrected event", centralDateTime: "2099-12-18T20:00", location: "New venue" };
let event: Event;
let writes: Partial<Event>[];
beforeEach(() => {
  vi.clearAllMocks();
  writes = [];
  event = { id: "existing", title: "Original", starts_at: "2099-12-17T02:00:00.000Z", location: "Old venue", status: "scheduled", mic_drop_booking_enabled: true };
  rpc.mockResolvedValue({ data: true, error: null });
  from.mockImplementation(() => {
    let patch: Partial<Event> = {};
    const filters: [string, unknown][] = [];
    const query = {
      update: (value: Partial<Event>) => { patch = value; return query; },
      eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
      select: () => query,
      single: async () => {
        if (filters.some(([key, value]) => event[key as keyof Event] !== value)) return { data: null, error: {} };
        writes.push(patch);
        Object.assign(event, patch);
        return { data: { id: event.id }, error: null };
      },
    };
    return query;
  });
});
describe("Admin Mic Drop event corrections", () => {
  it("updates the same event with the corrected name, Central Time date and location", async () => {
    await save({ data, context });
    expect(event).toMatchObject({ id: "existing", title: "Corrected event", starts_at: "2099-12-19T02:00:00.000Z", location: "New venue" });
    expect(writes).toEqual([{ title: "Corrected event", starts_at: "2099-12-19T02:00:00.000Z", location: "New venue" }]);
    expect(from).toHaveBeenCalledExactlyOnceWith("events");
  });
  it("denies non-administrators before reading or writing events", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    await expect(save({ data, context })).rejects.toThrow("Administrator access required");
    expect(from).not.toHaveBeenCalled();
  });
  it("fails closed when role verification fails", async () => {
    rpc.mockResolvedValue({ data: true, error: {} });
    await expect(save({ data, context })).rejects.toThrow("Administrator access required");
    expect(from).not.toHaveBeenCalled();
  });
  it("does not modify a non-Mic Drop event", async () => {
    event.mic_drop_booking_enabled = false;
    await expect(save({ data, context })).rejects.toThrow("Only a scheduled Mic Drop event can be edited");
    expect(writes).toEqual([]);
  });
  it("does not modify completed events", async () => {
    event.status = "completed";
    await expect(save({ data, context })).rejects.toThrow("Only a scheduled Mic Drop event can be edited");
    expect(writes).toEqual([]);
  });
  it("does not modify a different event", async () => {
    await expect(save({ data: { ...data, eventId: "another" }, context })).rejects.toThrow();
    expect(writes).toEqual([]);
  });
});