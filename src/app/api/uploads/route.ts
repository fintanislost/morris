import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function generateFilename(ext: string): string {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return `img_${id}${ext}`;
}

function extensionForType(mimeType: string): string {
  const map: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
  };
  return map[mimeType] ?? ".jpg";
}

export async function POST(request: NextRequest) {
  ensureUploadsDir();

  const contentType = request.headers.get("content-type") ?? "";

  // ── JSON body with URL → download and save locally ────────────
  if (contentType.includes("application/json")) {
    const body = await request.json();
    const url = body.url;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { error: "URL is required" },
        { status: 400 },
      );
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (!res.ok) {
        return NextResponse.json(
          { error: "Failed to download image" },
          { status: 400 },
        );
      }

      const type = res.headers.get("content-type")?.split(";")[0] ?? "";
      if (!ALLOWED_TYPES.has(type)) {
        return NextResponse.json(
          { error: `Unsupported image type: ${type}. Allowed: JPEG, PNG, WebP, GIF` },
          { status: 400 },
        );
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > MAX_SIZE) {
        return NextResponse.json(
          { error: "Image exceeds 5MB limit" },
          { status: 400 },
        );
      }

      const filename = generateFilename(extensionForType(type));
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);

      return NextResponse.json({ url: `/uploads/${filename}` }, { status: 201 });
    } catch (e: any) {
      if (e.name === "AbortError") {
        return NextResponse.json(
          { error: "Download timed out (10s limit)" },
          { status: 400 },
        );
      }
      return NextResponse.json(
        { error: "Failed to download image" },
        { status: 400 },
      );
    }
  }

  // ── Multipart form data → file upload ─────────────────────────
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 },
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: `Unsupported image type: ${file.type}. Allowed: JPEG, PNG, WebP, GIF` },
        { status: 400 },
      );
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "Image exceeds 5MB limit" },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = generateFilename(extensionForType(file.type));
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);

    return NextResponse.json({ url: `/uploads/${filename}` }, { status: 201 });
  }

  return NextResponse.json(
    { error: "Expected multipart form data or JSON with url" },
    { status: 400 },
  );
}
