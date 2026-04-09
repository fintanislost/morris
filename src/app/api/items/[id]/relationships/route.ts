import { NextRequest, NextResponse } from "next/server";
import { addRelationship } from "@/server/relationships";
import { createRelationshipSchema } from "@/lib/validations/relationship";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = createRelationshipSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = addRelationship(id, parsed.data);
  if (!result) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }

  return NextResponse.json(result, { status: 201 });
}
