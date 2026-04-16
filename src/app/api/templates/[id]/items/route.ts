import { NextRequest, NextResponse } from "next/server";
import { addTemplateItem } from "@/server/templates";
import { addTemplateItemSchema } from "@/lib/validations/template";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = addTemplateItemSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = addTemplateItem(id, parsed.data);
  if (!result) {
    return NextResponse.json(
      { error: "Template or item not found" },
      { status: 404 },
    );
  }
  return NextResponse.json(result, { status: 201 });
}
