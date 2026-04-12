import { NextRequest, NextResponse } from "next/server";
import { findSimilarItems } from "@/server/items";

export function GET(request: NextRequest) {
  const name = request.nextUrl.searchParams.get("name") ?? "";
  const brand = request.nextUrl.searchParams.get("brand") ?? undefined;

  if (!name.trim()) {
    return NextResponse.json({ duplicates: [] });
  }

  const duplicates = findSimilarItems(name, brand, 0.5);
  return NextResponse.json({ duplicates: duplicates.slice(0, 5) });
}
