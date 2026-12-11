/** Shared creation/receipt contract. Historical receipt compatibility stays server-only. */
export const CART_KIND = "merch_cart";
export const CART_MAX_LINES = 20;
export const CART_MAX_QUANTITY = 10;
export const CART_MAX_TOTAL = 20;
export function validCartQuantities(quantities: readonly number[]) {
  return quantities.length > 0 && quantities.length <= CART_MAX_LINES
    && quantities.every(q => Number.isInteger(q) && q >= 1 && q <= CART_MAX_QUANTITY)
    && quantities.reduce((total, q) => total + q, 0) <= CART_MAX_TOTAL;
}