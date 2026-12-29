import { describe, expect, it } from "vitest";
import { normalizeShopDomain, toCents, verifyOAuthHmac, verifyWebhookHmac } from "./shopify.server";

async function signHex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function signBase64(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  return btoa(String.fromCharCode(...sig));
}

describe("shopify.server helpers", () => {
  it("normalizes valid myshopify domains and rejects invalid hosts", () => {
    expect(normalizeShopDomain("https://Artist-Shop.myshopify.com/admin")).toBe("artist-shop.myshopify.com");
    expect(normalizeShopDomain("myband.myshopify.com")).toBe("myband.myshopify.com");
    expect(normalizeShopDomain("evil.example.com")).toBeNull();
    expect(normalizeShopDomain("artist.myshopify.com.evil.com")).toBeNull();
  });

  it("verifies valid OAuth HMAC and rejects tampered query parameters", async () => {
    const secret = "test_shopify_secret";
    const hmac = await signHex("code=abc123&shop=artist.myshopify.com&state=user.nonce", secret);
    const params = new URLSearchParams({ shop: "artist.myshopify.com", code: "abc123", state: "user.nonce", hmac });
    expect(await verifyOAuthHmac(params, secret)).toBe(true);

    params.set("shop", "other.myshopify.com");
    expect(await verifyOAuthHmac(params, secret)).toBe(false);
  });

  it("verifies valid webhook HMAC and rejects tampered payloads", async () => {
    const secret = "test_shopify_secret";
    const body = JSON.stringify({ id: 42, title: "Tour Hoodie" });
    const header = await signBase64(body, secret);
    expect(await verifyWebhookHmac(body, header, secret)).toBe(true);
    expect(await verifyWebhookHmac(`${body} `, header, secret)).toBe(false);
    expect(await verifyWebhookHmac(body, null, secret)).toBe(false);
  });

  it("converts Shopify price strings to integer cents", () => {
    expect(toCents("29.99")).toBe(2999);
    expect(toCents("0")).toBe(0);
    expect(toCents("invalid")).toBe(0);
  });
});