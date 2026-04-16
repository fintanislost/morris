import { NextRequest, NextResponse } from "next/server";
import { getTemplate, updateTemplate, deleteTemplate, addTemplateItem } from "@/server/templates";
import { updateTemplateSchema, addTemplateItemSchema } from "@/lib/validations/template";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const tmpl = getTemplate(id);
  if (!tmpl) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }
  return NextResponse.json(tmpl);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = updateTemplateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = updateTemplate(id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const deleted = deleteTemplate(id);
  if (!deleted) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
