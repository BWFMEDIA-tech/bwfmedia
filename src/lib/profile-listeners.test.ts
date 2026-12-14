import { describe, expect, it, vi } from 'vitest';
import { countProfileListeners, getProfileTotalStreams } from './profile-listeners';
describe('public monthly listeners', () => {
  it('counts one listener once across repeated songs', () => {
    expect(countProfileListeners([{ user_id: 'fan' }, { user_id: 'fan' }, { user_id: 'other' }], 'artist')).toBe(2);
  });
  it('does not invent anonymous listeners or count the artist', () => {
    expect(countProfileListeners([{ user_id: null }, { user_id: 'artist' }], 'artist')).toBe(0);
  });
});

type StreamRow = {
  artist_id: string;
  valid_stream: boolean;
  is_suspicious: boolean;
  stream_environment: string;
  created_at: string;
};

function streamClient(rows: StreamRow[], error: Error | null = null) {
  const filters: Array<[keyof StreamRow, unknown]> = [];
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn((key: keyof StreamRow, value: unknown) => {
      filters.push([key, value]);
      return query;
    }),
    then: (resolve: (value: { count: number | null; error: Error | null }) => unknown) =>
      Promise.resolve(resolve({
        count: error ? null : rows.filter(row => filters.every(([key, value]) => row[key] === value)).length,
        error,
      })),
  };
  const from = vi.fn(() => query);
  return { client: { from } as unknown as Parameters<typeof getProfileTotalStreams>[0], from, query };
}

const qualified: StreamRow = {
  artist_id: 'artist', valid_stream: true, is_suspicious: false,
  stream_environment: 'live', created_at: '2025-01-01',
};

describe('public total streams', () => {
  it('counts all-time streams, including more than a 1,000-row page, without reading private rows', async () => {
    const { client, from, query } = streamClient(Array.from({ length: 1501 }, () => ({ ...qualified })));
    expect(await getProfileTotalStreams(client, 'artist')).toBe(1501);
    expect(from).toHaveBeenCalledWith('stream_events');
    expect(query.select).toHaveBeenCalledWith('id', { count: 'exact', head: true });
  });
  it('does not count another artist’s streams', async () => {
    const { client } = streamClient([qualified, { ...qualified, artist_id: 'other' }]);
    expect(await getProfileTotalStreams(client, 'artist')).toBe(1);
  });
  it('does not count unqualified plays', async () => {
    const { client } = streamClient([qualified, { ...qualified, valid_stream: false }]);
    expect(await getProfileTotalStreams(client, 'artist')).toBe(1);
  });
  it('does not count suspicious streams', async () => {
    const { client } = streamClient([qualified, { ...qualified, is_suspicious: true }]);
    expect(await getProfileTotalStreams(client, 'artist')).toBe(1);
  });
  it('does not count test-environment streams', async () => {
    const { client } = streamClient([qualified, { ...qualified, stream_environment: 'test' }]);
    expect(await getProfileTotalStreams(client, 'artist')).toBe(1);
  });
  it('returns zero for an artist with no qualified streams', async () => {
    expect(await getProfileTotalStreams(streamClient([]).client, 'artist')).toBe(0);
  });
  it('returns unavailable rather than a fabricated zero on read failure', async () => {
    expect(await getProfileTotalStreams(streamClient([], new Error('unavailable')).client, 'artist')).toBeNull();
  });
});
