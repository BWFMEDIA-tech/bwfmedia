import { describe, expect, it } from 'vitest';
import { countProfileListeners } from './profile-listeners';
describe('public monthly listeners', () => {
  it('counts one listener once across repeated songs', () => {
    expect(countProfileListeners([{ user_id: 'fan' }, { user_id: 'fan' }, { user_id: 'other' }], 'artist')).toBe(2);
  });
  it('does not invent anonymous listeners or count the artist', () => {
    expect(countProfileListeners([{ user_id: null }, { user_id: 'artist' }], 'artist')).toBe(0);
  });
});
