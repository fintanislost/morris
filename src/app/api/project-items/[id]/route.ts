import { NextRequest, NextResponse } from "next/server";
import { updateProjectItem, removeProjectItem } from "@/server/projects";
import { updateProjectItemSchema } from "@/lib/validations/project";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = await request.json();
  const parsed = updateProjectItemSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const updated = updateProjectItem(id, parsed.data);
  if (!updated) {
    return NextResponse.json(
      { error: "Project item not found" },
      { status: 404 },
    );
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const removed = removeProjectItem(id);
  if (!removed) {
    return NextResponse.json(
      { error: "Project item not found" },
      { status: 404 },
    );
  }
  return new NextResponse(null, { status: 204 });
}
