import { NextRequest, NextResponse } from "next/server";
import { deleteSentiment } from "@/server/sentiments";

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deleted = deleteSentiment(id);
  if (!deleted) {
    return NextResponse.json({ error: "Sentiment not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
