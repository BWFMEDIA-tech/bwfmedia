import { Capacitor } from '@capacitor/core';
import { APPLE_PRODUCTS, type ApplePlanId } from './apple-products';
export function isNativeIOS(): boolean { return Capacitor.getPlatform() === 'ios'; }

let operation: Promise<unknown> = Promise.resolve();
export function withApplePurchases<T>(userId: string, publicKey: string, action: (sdk: typeof import('@revenuecat/purchases-capacitor').Purchases) => Promise<T>): Promise<T> {
  const run = operation.catch(() => {}).then(async () => {
    if (!isNativeIOS() || !publicKey.startsWith('appl_')) throw new Error('Apple subscriptions are not available in this app yet.');
    const { Purchases } = await import('@revenuecat/purchases-capacitor');
    if (!(await Purchases.isConfigured()).isConfigured) await Purchases.configure({ apiKey: publicKey, appUserID: userId });
    else await Purchases.logIn({ appUserID: userId });
    return action(Purchases);
  });
  operation = run;
  return run;
}
export async function purchaseApplePlan(userId: string, key: string, plan: ApplePlanId) {
  return withApplePurchases(userId, key, async (sdk) => {
    const { products } = await sdk.getProducts({ productIdentifiers: [APPLE_PRODUCTS[plan]] });
    const product = products.find((p) => p.identifier === APPLE_PRODUCTS[plan]);
    if (!product) throw new Error('This subscription is not available from Apple yet.');
    await sdk.purchaseStoreProduct({ product });
  });
}
