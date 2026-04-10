import { NextRequest, NextResponse } from "next/server";
import { attachItem } from "@/server/projects";
import { createProjectItemSchema } from "@/lib/validations/project";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = createProjectItemSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = attachItem(id, parsed.data);
  if (!result) {
    return NextResponse.json(
      { error: "Project or item not found" },
      { status: 404 },
    );
  }

  return NextResponse.json(result, { status: 201 });
}
