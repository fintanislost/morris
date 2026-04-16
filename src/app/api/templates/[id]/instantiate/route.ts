import { NextRequest, NextResponse } from "next/server";
import { instantiateTemplate } from "@/server/templates";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const projectId = instantiateTemplate(id);

  if (!projectId) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }

  return NextResponse.json({ projectId }, { status: 201 });
}
