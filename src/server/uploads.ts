import fs from "fs";
import path from "path";
import { getUploadsDir } from "@/app/api/uploads/_lib";

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const FETCH_TIMEOUT_MS = 10_000;

const EXT_FOR_TYPE: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
};

function randFilename(ext: string): string {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return `img_${id}${ext}`;
}

export type FetchImageResult =
  | { ok: true; path: string }
  | { ok: false; error: string };

/**
 * Download an HTTP(S) image URL into the uploads directory. Returns the
 * public path to record in `primary_image_url` on success, or an error
 * string on failure. Never throws for operational failures — the caller
 * decides how to surface them.
 *
 * Allowed content types: jpeg, png, webp, gif, svg+xml.
 * Timeout: 10s per request.
 * Size cap: 5 MB.
 */
export async function fetchImageToUploads(url: string): Promise<FetchImageResult> {
  if (!url || typeof url !== "string") {
    return { ok: false, error: "URL is required" };
  }
  if (!/^https?:\/\//i.test(url)) {
    return { ok: false, error: "URL must be http:// or https://" };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };

    const type = res.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!ALLOWED_IMAGE_TYPES.has(type)) {
      return { ok: false, error: `unsupported content type: ${type || "(missing)"}` };
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_IMAGE_SIZE) {
      return { ok: false, error: `image exceeds ${MAX_IMAGE_SIZE} bytes` };
    }

    const ext = EXT_FOR_TYPE[type] ?? ".jpg";
    const filename = randFilename(ext);
    const dir = getUploadsDir();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), buf);
    return { ok: true, path: `/uploads/${filename}` };
  } catch (err) {
    const e = err as { name?: string };
    if (e?.name === "AbortError") {
      return { ok: false, error: "timeout (10s)" };
    }
    return { ok: false, error: (err as Error).message || "fetch failed" };
  } finally {
    clearTimeout(timeout);
  }
}
