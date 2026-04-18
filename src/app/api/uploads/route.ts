import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getUploadsDir } from "./_lib";
import {
  fetchImageToUploads,
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_SIZE,
} from "@/server/uploads";

function ensureUploadsDir() {
  const dir = getUploadsDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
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
    "image/svg+xml": ".svg",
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

    const result = await fetchImageToUploads(url);
    if (!result.ok) {
      return NextResponse.json(
        { error: `Failed to download image: ${result.error}` },
        { status: 400 },
      );
    }
    return NextResponse.json({ url: result.path }, { status: 201 });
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

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: `Unsupported image type: ${file.type}. Allowed: JPEG, PNG, WebP, GIF, SVG` },
        { status: 400 },
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "Image exceeds 5MB limit" },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const filename = generateFilename(extensionForType(file.type));
    fs.writeFileSync(path.join(getUploadsDir(), filename), buffer);

    return NextResponse.json({ url: `/uploads/${filename}` }, { status: 201 });
  }

  return NextResponse.json(
    { error: "Expected multipart form data or JSON with url" },
    { status: 400 },
  );
}
