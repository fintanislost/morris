import { NextRequest, NextResponse } from "next/server";
import { batchUpdateItems } from "@/server/items";

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const { ids, updates } = body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json(
      { error: "ids array is required and must not be empty" },
      { status: 400 },
    );
  }

  if (!updates || typeof updates !== "object") {
    return NextResponse.json(
      { error: "updates object is required" },
      { status: 400 },
    );
  }

  const changed = batchUpdateItems(ids, updates);
  return NextResponse.json({ changed });
}
