import { describe, expect, it, vi } from 'vitest';
import { ArenaStreamTracker, isAudible } from './arena-stream-credit';

const flush = () => new Promise((r) => setTimeout(r, 0));
function listen(tracker: ArenaStreamTracker, from: number, to: number, audible = true) {
  for (let s = from; s <= to; s++) tracker.sample(s, s * 1000, audible, false);
}
function api(eventId: string | null = 'event-1', qualified = true) {
  return { start: vi.fn(async () => eventId), progress: vi.fn(async () => qualified) };
}

describe('Arena room listener stream', () => {
  it('reports one stream after 30 audible seconds, not before', async () => {
    const a = api(); const t = new ArenaStreamTracker(a, 'track');
    listen(t, 0, 1); await flush();
    listen(t, 2, 29);
    expect(a.progress).not.toHaveBeenCalled();
    listen(t, 30, 30); await flush();
    expect(a.progress).toHaveBeenCalledTimes(1);
    expect(a.progress).toHaveBeenCalledWith('event-1', 30);
    listen(t, 31, 90); await flush();
    expect(a.start).toHaveBeenCalledTimes(1);
    expect(a.progress).toHaveBeenCalledTimes(1);
    expect(t.state).toBe('qualified');
  });
  it('never opens a record for a muted listener', async () => {
    const a = api(); const t = new ArenaStreamTracker(a, 'track');
    listen(t, 0, 60, false); await flush();
    expect(a.start).not.toHaveBeenCalled();
  });
  it('does not count muted time toward the 30 seconds', async () => {
    const a = api(); const t = new ArenaStreamTracker(a, 'track');
    listen(t, 0, 10); await flush();
    listen(t, 11, 50, false);
    listen(t, 51, 69); await flush();
    expect(a.progress).not.toHaveBeenCalled();
    listen(t, 70, 72); await flush();
    expect(a.progress).toHaveBeenCalledTimes(1);
  });
  it('a listener who leaves before 30 seconds reports nothing', async () => {
    const a = api(); const t = new ArenaStreamTracker(a, 'track');
    listen(t, 0, 20); await flush();
    expect(a.progress).not.toHaveBeenCalled();
  });
  it('stops when the server says the listener is not eligible', async () => {
    const a = api(null); const t = new ArenaStreamTracker(a, 'track');
    listen(t, 0, 1); await flush(); listen(t, 2, 60); await flush();
    expect(a.start).toHaveBeenCalledTimes(1);
    expect(a.progress).not.toHaveBeenCalled();
  });
  it('retries a refused report no sooner than three seconds later', async () => {
    const a = api('event-1', false); const t = new ArenaStreamTracker(a, 'track');
    listen(t, 0, 1); await flush(); listen(t, 2, 30); await flush();
    listen(t, 31, 32); await flush();
    expect(a.progress).toHaveBeenCalledTimes(1);
    listen(t, 33, 33); await flush();
    expect(a.progress).toHaveBeenCalledTimes(2);
  });
  it('treats paused, ended, muted or zero-volume audio as not heard', () => {
    const on = { paused: false, ended: false, muted: false, volume: 0.8 };
    expect(isAudible(on)).toBe(true);
    expect(isAudible({ ...on, muted: true })).toBe(false);
    expect(isAudible({ ...on, volume: 0 })).toBe(false);
    expect(isAudible({ ...on, paused: true })).toBe(false);
    expect(isAudible({ ...on, ended: true })).toBe(false);
  });
});
