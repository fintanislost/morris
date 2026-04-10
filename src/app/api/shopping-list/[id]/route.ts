import { NextRequest, NextResponse } from "next/server";
import {
  updateShoppingListItem,
  deleteShoppingListItem,
} from "@/server/projects";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const updated = updateShoppingListItem(id, {
    isPurchased: body.isPurchased,
    desiredQuantity: body.desiredQuantity,
  });

  if (!updated) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deleted = deleteShoppingListItem(id);
  if (!deleted) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
