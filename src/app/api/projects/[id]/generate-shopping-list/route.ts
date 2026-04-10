import { NextRequest, NextResponse } from "next/server";
import { generateShoppingList, getProject } from "@/server/projects";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const proj = getProject(id);
  if (!proj) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const count = generateShoppingList(id);
  const updated = getProject(id);

  return NextResponse.json({
    generated: count,
    shoppingList: updated?.shoppingList ?? [],
  });
}
