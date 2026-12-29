export const SHOPIFY_SCOPES = "read_products,read_inventory,read_orders,read_customers";

export function hasShopifyCreds(): boolean {
  return Boolean(process.env["SHOPIFY_API_KEY"] && process.env["SHOPIFY_API_SECRET"]);
}

export function getShopifyCreds() {
  const key = process.env["SHOPIFY_API_KEY"];
  const secret = process.env["SHOPIFY_API_SECRET"];
  if (!key || !secret) throw new Error("Shopify API credentials are not configured yet.");
  return { key, secret };
}

export function normalizeShopDomain(input: string): string | null {
  const v = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(v)) return null;
  return v;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function hmacSha256(message: string, secret: string): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return new Uint8Array(sig);
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i] ?? 0);
  return btoa(binary);
}

// Shopify HMAC for OAuth install callback: hex digest over sorted query string (excluding `hmac` and `signature`).
export async function verifyOAuthHmac(params: URLSearchParams, secret: string): Promise<boolean> {
  const hmac = params.get("hmac");
  if (!hmac) return false;
  const expected = hexToBytes(hmac);
  if (!expected) return false;
  const entries: [string, string][] = [];
  params.forEach((value, key) => {
    if (key !== "hmac" && key !== "signature") entries.push([key, value]);
  });
  entries.sort(([a], [b]) => a.localeCompare(b));
  const message = entries.map(([k, v]) => `${k}=${v}`).join("&");
  const digest = await hmacSha256(message, secret);
  return constantTimeEqual(expected, digest);
}

// Webhook HMAC: base64 over raw body using SHOPIFY_API_SECRET.
export async function verifyWebhookHmac(
  rawBody: string,
  headerHmac: string | null,
  secret: string,
): Promise<boolean> {
  if (!headerHmac) return false;
  const digest = bytesToBase64(await hmacSha256(rawBody, secret));
  const encoder = new TextEncoder();
  return constantTimeEqual(encoder.encode(headerHmac), encoder.encode(digest));
}

export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function exchangeCodeForToken(shop: string, code: string) {
  const { key, secret } = getShopifyCreds();
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: key, client_secret: secret, code }),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`);
  return (await res.json()) as { access_token: string; scope: string };
}

export async function shopifyRest(shop: string, token: string, path: string) {
  const res = await fetch(`https://${shop}/admin/api/2024-10/${path}`, {
    headers: { "X-Shopify-Access-Token": token, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Shopify REST ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function fetchShopInfo(shop: string, token: string) {
  const j = (await shopifyRest(shop, token, "shop.json")) as {
    shop: { name: string; email: string; currency: string };
  };
  return j.shop;
}

export async function fetchAllProducts(shop: string, token: string) {
  const j = (await shopifyRest(shop, token, "products.json?limit=250&status=active")) as {
    products: ShopifyProduct[];
  };
  return j.products ?? [];
}

export async function registerWebhooks(shop: string, token: string, origin: string) {
  const topics = [
    "products/update",
    "products/create",
    "products/delete",
    "inventory_levels/update",
    "orders/paid",
    "orders/create",
  ];
  const address = `${origin}/api/public/shopify/webhook`;
  for (const topic of topics) {
    await fetch(`https://${shop}/admin/api/2024-10/webhooks.json`, {
      method: "POST",
      headers: { "X-Shopify-Access-Token": token, "Content-Type": "application/json" },
      body: JSON.stringify({ webhook: { topic, address, format: "json" } }),
    }).catch((e) => console.error(`[shopify] webhook ${topic} register failed`, e));
  }
}

export interface ShopifyVariant {
  id: number;
  title: string;
  sku: string;
  price: string;
  compare_at_price: string | null;
  inventory_quantity: number;
  option1: string | null;
  option2: string | null;
  option3: string | null;
  image_id: number | null;
}

export interface ShopifyProduct {
  id: number;
  handle: string;
  title: string;
  body_html: string;
  vendor: string;
  product_type: string;
  tags: string;
  status: string;
  image: { src: string } | null;
  images: { id: number; src: string }[];
  variants: ShopifyVariant[];
}

export function toCents(price: string): number {
  const f = parseFloat(price);
  return Math.round((Number.isFinite(f) ? f : 0) * 100);
}