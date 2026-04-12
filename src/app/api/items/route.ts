import { NextRequest, NextResponse } from "next/server";
import { listItems, createItem } from "@/server/items";
import { createItemSchema } from "@/lib/validations/item";

function parseMulti(value: string | null): string[] | undefined {
  if (!value) return undefined;
  return value.split(",").map((v) => v.trim()).filter(Boolean);
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const filters = {
    itemType: parseMulti(params.get("itemType")),
    brand: parseMulti(params.get("brand")),
    locationId: parseMulti(params.get("locationId")),
    colorFamily: parseMulti(params.get("colorFamily")),
    tag: params.get("tag") ?? undefined,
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
