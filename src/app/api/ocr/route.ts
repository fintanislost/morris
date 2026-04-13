import { NextRequest, NextResponse } from "next/server";
import Tesseract from "tesseract.js";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_SIZE = 10 * 1024 * 1024; // 10MB for OCR images

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json(
      { error: "Expected multipart/form-data with an image file" },
      { status: 400 },
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return NextResponse.json(
      { error: "No image file provided" },
      { status: 400 },
    );
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported image type: ${file.type}` },
      { status: 400 },
    );
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json(
      { error: "Image exceeds 10MB limit" },
      { status: 400 },
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());

    const result = await Tesseract.recognize(buffer, "eng");

    // Extract lines from full text, use overall confidence
    const fullText = result.data.text ?? "";
    const confidence = Math.round((result.data as any).confidence ?? 80);
    const lines = fullText
      .split("\n")
      .map((t: string) => t.trim())
      .filter((t: string) => t.length >= 3)
      .map((text: string) => ({ text, confidence }));

    return NextResponse.json({ lines });
  } catch (e: any) {
    return NextResponse.json(
      { error: "OCR processing failed: " + (e.message ?? "unknown error") },
      { status: 500 },
    );
  }
}
