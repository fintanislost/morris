import { NextRequest, NextResponse } from "next/server";
import { deleteRelationship } from "@/server/relationships";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deleted = deleteRelationship(id);
  if (!deleted) {
    return NextResponse.json(
      { error: "Relationship not found" },
      { status: 404 },
    );
  }
  return new NextResponse(null, { status: 204 });
}
