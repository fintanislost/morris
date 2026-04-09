import { NextRequest, NextResponse } from "next/server";
import { addSentiment, getSentimentsForItem } from "@/server/sentiments";
import { createSentimentSchema } from "@/lib/validations/sentiment";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const sentiments = getSentimentsForItem(id);
  return NextResponse.json({ sentiments });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = createSentimentSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = addSentiment(id, parsed.data);
  if (!result) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }

  return NextResponse.json(result, { status: 201 });
}
