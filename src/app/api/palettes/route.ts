import { NextRequest, NextResponse } from "next/server";
import { listPalettes, createPalette } from "@/server/palettes";
import { createPaletteSchema } from "@/lib/validations/palette";

export function GET() {
  const palettes = listPalettes();
  return NextResponse.json({ palettes });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createPaletteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const created = createPalette(parsed.data);
  return NextResponse.json(created, { status: 201 });
}
