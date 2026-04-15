import { NextRequest, NextResponse } from "next/server";
import {
  getPalette,
  updatePalette,
  deletePalette,
  getMatchingItems,
} from "@/server/palettes";
import { updatePaletteSchema } from "@/lib/validations/palette";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const palette = getPalette(id);
  if (!palette) {
    return NextResponse.json({ error: "Palette not found" }, { status: 404 });
  }
  const matchingItems = getMatchingItems(id);
  return NextResponse.json({ ...palette, matchingItems });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = updatePaletteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = updatePalette(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Palette not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deleted = deletePalette(id);
  if (!deleted) {
    return NextResponse.json({ error: "Palette not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
