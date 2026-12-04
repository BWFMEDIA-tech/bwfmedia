import { useServerFn } from "@tanstack/react-start";
import { prepareR2Upload, finishR2Upload } from "./upload.functions";
import type { MediaBucket } from "./media-reference";

/** Direct bytes go to R2, never through the app or legacy storage. */
export async function putR2File(file: Blob, url: string, headers: Record<string, string>, onProgress?: (percent: number) => void): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.timeout = 30 * 60 * 1000;
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 95));
    };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("R2 upload failed. Please retry; no legacy upload was attempted."));
    xhr.onerror = () => reject(new Error("Upload interrupted. Check your connection and retry."));
    xhr.ontimeout = () => reject(new Error("Upload timed out. Please retry."));
    xhr.onabort = () => reject(new Error("Upload canceled."));
    xhr.send(file);
  });
}

/** Ready for category-by-category integration after all existing readers accept R2 references. */
export function useR2Upload() {
  const prepare = useServerFn(prepareR2Upload);
  const finish = useServerFn(finishR2Upload);
  return async (bucket: MediaBucket, file: File, onProgress?: (percent: number) => void) => {
    onProgress?.(0);
    const pending = await prepare({ data: { bucket, filename: file.name, contentType: file.type || "application/octet-stream", size: file.size } });
    await putR2File(file, pending.url, pending.headers, onProgress);
    const verified = await finish({ data: { uploadId: pending.uploadId } });
    onProgress?.(100);
    return verified;
  };
}