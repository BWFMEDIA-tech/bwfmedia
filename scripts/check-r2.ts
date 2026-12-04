import { R2Storage, r2ConfigFromEnvironment } from "../src/lib/storage/r2.server";

// Read-only. Do not log requests, headers, object inventories or signed URLs.
try {
  const storage = new R2Storage(r2ConfigFromEnvironment(process.env));
  console.log("R2 configuration is available.");
  const connection = await storage.checkConnection();
  console.log("R2 S3 connection verified.");
  const privacy = await storage.checkPrivacy();
  console.log(JSON.stringify({ ...connection, ...privacy, productionCutover: false }));
} catch (error) {
  // Only our own fixed diagnostics are safe; provider errors may contain credentials.
  const message = error instanceof Error ? error.message : "";
  const safe = /^(R2 connection check failed \(\d{3}\)|Unable to sign R2 connection check|Unable to reach R2 storage|Unable to verify R2 media privacy|R2 connection is not fully configured|Invalid R2 account or bucket configuration|Invalid connection configuration)$/.test(message);
  console.error(safe ? message : "R2 verification could not complete. Check the configured credentials and bucket access.");
  process.exitCode = 1;
}