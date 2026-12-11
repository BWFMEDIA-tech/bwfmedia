import { describe, expect, it } from 'vitest';
import { CART_KIND, validCartQuantities } from './cart-policy';
describe('shared cart contract', () => {
  it('uses merch_cart for new purchases', () => expect(CART_KIND).toBe('merch_cart'));
  it('allows twenty total items and ten per line', () => expect(validCartQuantities([10, 10])).toBe(true));
  it('rejects more than twenty total items', () => expect(validCartQuantities([10, 10, 1])).toBe(false));
  it('rejects more than ten per line', () => expect(validCartQuantities([11])).toBe(false));
  it.each([[], [0], [-1], [1.5], [NaN], Array<number>(21).fill(1)].map(q => ({ q })))('rejects invalid quantities $q', ({ q }) => expect(validCartQuantities(q)).toBe(false));
});
