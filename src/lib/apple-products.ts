export const APPLE_PRODUCTS = {
  listener_premium: 'com.tunevio.app.listenerpremium.monthly',
  listener_fan_premium: 'com.tunevio.app.fanpremium.monthly',
  listener_student: 'com.tunevio.app.student.monthly',
  artist_pro: 'com.tunevio.app.artistpro.monthly',
  label_plan: 'com.tunevio.app.label.monthly',
} as const;
export type ApplePlanId = keyof typeof APPLE_PRODUCTS;
export function applePlanForProduct(product: string): ApplePlanId | null {
  for (const [plan, id] of Object.entries(APPLE_PRODUCTS)) if (id === product) return plan as ApplePlanId;
  return null;
}
