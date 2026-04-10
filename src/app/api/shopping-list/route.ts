import { NextRequest, NextResponse } from "next/server";
import { getShoppingList } from "@/server/projects";

export function GET(request: NextRequest) {
  const projectId =
    request.nextUrl.searchParams.get("projectId") ?? undefined;
  const list = getShoppingList(projectId);
  return NextResponse.json({ items: list });
}
