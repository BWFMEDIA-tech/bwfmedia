import { AwsClient } from "aws4fetch";
import { r2ObjectKey, type R2Reference } from "./media-reference";

export type R2Config = {
  accountId: string;
  bucketName: string;
  accessKeyId: string;
  secretAccessKey: string;
  managementKey: string;
  gatewayKey: string;
  gatewayBase: string;
};

/** Call only inside a server handler or an operator's local diagnostic. */
export function r2ConfigFromEnvironment(env: Record<string, string | undefined>, purpose: "public-artwork" | "private-media" = "public-artwork"): R2Config {
  const accountId = env["R2_ACCOUNT_ID"];
  // Never default private files to the connected public artwork bucket.
  const bucketName = purpose === "private-media" ? env["R2_PRIVATE_BUCKET_NAME"] : env["R2_BUCKET_NAME"];
  const accessKeyId = env["R2_ACCESS_KEY_ID"];
  const secretAccessKey = env["R2_SECRET_ACCESS_KEY"];
  const managementKey = env["CLOUDFLARE_API_KEY"];
  const gatewayKey = env["LOVABLE_API_KEY"];
  if (!accountId || !bucketName || !accessKeyId || !secretAccessKey || !managementKey || !gatewayKey) {
    throw new Error("R2 connection is not fully configured");
  }
  if (!/^[a-f0-9]{32}$/.test(accountId) || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucketName)) {
    throw new Error("Invalid R2 account or bucket configuration");
  }
  const gatewayBase = env["CONNECTOR_GATEWAY_BASE_URL"] ?? "https://connector-gateway.lovable.dev";
  if (!gatewayBase.startsWith("https://")) throw new Error("Invalid connection configuration");
  return { accountId, bucketName, accessKeyId, secretAccessKey, managementKey, gatewayKey, gatewayBase };
}

export class R2Storage {
  private readonly aws: AwsClient;
  constructor(private readonly config: R2Config, private readonly request: typeof fetch = fetch) {
    this.aws = new AwsClient({
      accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey,
      service: "s3", region: "auto", retries: 0,
    });
  }

  private objectUrl(key?: string): URL {
    const url = new URL(`https://${this.config.accountId}.r2.cloudflarestorage.com`);
    url.pathname = `/${this.config.bucketName}${key ? `/${key.split("/").map(encodeURIComponent).join("/")}` : ""}`;
    return url;
  }

  /** Read-only verification; never lists object keys or returns credentials. */
  async checkConnection(): Promise<{ connected: true }> {
    let signed: Request;
    try {
      signed = await this.aws.sign(this.objectUrl(), { method: "HEAD" });
    } catch {
      throw new Error("Unable to sign R2 connection check");
    }
    let response: Response;
    try {
      response = await this.request(signed, { signal: AbortSignal.timeout(20000) });
    } catch {
      throw new Error("Unable to reach R2 storage");
    }
    if (!response.ok) throw new Error(`R2 connection check failed (${response.status})`);
    return { connected: true };
  }

  /** A signed URL does not protect an object in a publicly accessible bucket. */
  async checkPrivacy(): Promise<{ privateMediaReady: boolean }> {
    const base = this.config.gatewayBase.replace(/\/$/, "");
    const prefix = `${base}/cloudflare/client/v4/accounts/${this.config.accountId}/r2/buckets/${this.config.bucketName}/domains`;
    const headers = {
      Authorization: `Bearer ${this.config.gatewayKey}`,
      "X-Connection-Api-Key": this.config.managementKey,
    };
    const [managed, custom] = await Promise.all([
      this.request(`${prefix}/managed`, { headers }),
      this.request(`${prefix}/custom`, { headers }),
    ]);
    if (!managed.ok || !custom.ok) throw new Error("Unable to verify R2 media privacy");
    const managedData = await managed.json() as { success?: boolean; result?: { enabled?: boolean } };
    const customData = await custom.json() as { success?: boolean; result?: { domains?: { enabled?: boolean }[] } };
    if (managedData.success !== true || customData.success !== true ||
        typeof managedData.result?.enabled !== "boolean" || !Array.isArray(customData.result?.domains)) {
      throw new Error("Unable to verify R2 media privacy");
    }
    return { privateMediaReady: managedData.result.enabled === false &&
      customData.result.domains.every((domain) => domain.enabled === false) };
  }

  /** Server-only primitive. The caller must first authorize the exact media reference. */
  async signAuthorizedRead(reference: R2Reference, expiresIn = 600): Promise<string> {
    return this.presign(reference, "GET", expiresIn);
  }

  /** Not exposed through an upload endpoint until quotas/finalization are reviewed. */
  async signAuthorizedUpload(reference: R2Reference, contentType: string, size?: number): Promise<string> {
    if (!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(contentType)) throw new Error("Invalid media type");
    if (size !== undefined && (!Number.isSafeInteger(size) || size <= 0)) throw new Error("Invalid media size");
    return this.presign(reference, "PUT", 300, contentType, size);
  }

  /** Verified metadata, not a client-supplied claim about upload size. */
  async inspectAuthorizedObject(reference: R2Reference): Promise<{ size: number; contentType: string; etag: string }> {
    const response = await this.objectRequest(reference, "HEAD");
    const length = response.headers.get("content-length");
    const size = length === null ? NaN : Number(length);
    if (!Number.isSafeInteger(size) || size < 0) throw new Error("Unable to verify R2 object metadata");
    return { size, contentType: response.headers.get("content-type") ?? "application/octet-stream", etag: response.headers.get("etag") ?? "" };
  }

  /** Keeps audio seeking independent of a particular frontend player. */
  async readAuthorizedObject(reference: R2Reference, range?: string): Promise<Response> {
    if (range !== undefined && !/^bytes=\d+-\d*$/.test(range)) throw new Error("Invalid media byte range");
    return this.objectRequest(reference, "GET", range ? { Range: range } : undefined);
  }

  /** Operator-only migration primitive: caller authorizes source, destination and ownership first. */
  async copyAuthorizedBytes(reference: R2Reference, bytes: Uint8Array, contentType: string): Promise<void> {
    await this.objectRequest(reference, "PUT", { "Content-Type": contentType, "If-None-Match": "*" }, bytes);
  }

  async deleteAuthorizedObject(reference: R2Reference): Promise<void> {
    await this.objectRequest(reference, "DELETE");
  }

  private async objectRequest(reference: R2Reference, method: "GET" | "HEAD" | "PUT" | "DELETE", headers?: Record<string, string>, body?: Uint8Array): Promise<Response> {
    if (!(await this.checkPrivacy()).privateMediaReady) throw new Error("R2 private media access is not ready");
    try {
      const signed = await this.aws.sign(this.objectUrl(r2ObjectKey(reference)), {
        method, ...(headers ? { headers } : {}), ...(body ? { body: body as BodyInit } : {}),
      });
      const response = await this.request(signed, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`R2 object operation failed (${response.status})`);
      return response;
    } catch (error) {
      if (error instanceof Error && /^R2 object operation failed \(\d{3}\)$/.test(error.message)) throw error;
      throw new Error("Unable to reach R2 object storage");
    }
  }

  private async presign(reference: R2Reference, method: "GET" | "PUT", lifetime: number, contentType?: string, size?: number): Promise<string> {
    const key = r2ObjectKey(reference);
    if (!Number.isFinite(lifetime)) throw new Error("Invalid media link lifetime");
    // Fail closed on public or unverified access, including public custom domains.
    if (!(await this.checkPrivacy()).privateMediaReady) {
      throw new Error("R2 private media access is not ready");
    }
    const url = this.objectUrl(key);
    url.searchParams.set("X-Amz-Expires", String(Math.min(Math.max(Math.floor(lifetime), 60), 600)));
    // A signed PUT is normally reusable. Conditional writes prevent replacing
    // finalized bytes using the same still-valid URL.
    // Signing the byte length makes storage refuse a body of any other size,
    // so the declared (and limit-checked) size is the only size that can be stored.
    const headers = contentType
      ? { "Content-Type": contentType, "If-None-Match": "*", ...(size ? { "Content-Length": String(size) } : {}) }
      : undefined;
    const signed = await this.aws.sign(url, {
      method, ...(headers ? { headers } : {}), aws: { signQuery: true, allHeaders: true },
    });
    return signed.url;
  }
}