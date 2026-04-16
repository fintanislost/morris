import { NextRequest, NextResponse } from "next/server";
import { listTemplates, createTemplate } from "@/server/templates";
import { createTemplateSchema } from "@/lib/validations/template";

export function GET() {
  const templates = listTemplates();
  return NextResponse.json({ templates });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createTemplateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const created = createTemplate(parsed.data);
  return NextResponse.json(created, { status: 201 });
}
