import { NextRequest, NextResponse } from "next/server";
import { listItems, createItem } from "@/server/items";
import { createItemSchema } from "@/lib/validations/item";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const filters = {
    itemType: params.get("itemType") ?? undefined,
    brand: params.get("brand") ?? undefined,
    locationId: params.get("locationId") ?? undefined,
    hasSentiments: params.get("hasSentiments") === "true" || undefined,
  };

  const items = listItems(filters);
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createItemSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const created = createItem(parsed.data);
  return NextResponse.json(created, { status: 201 });
}
