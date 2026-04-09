import { NextRequest, NextResponse } from "next/server";
import { search } from "@/server/search";

export function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";

  if (!q.trim()) {
    return NextResponse.json({ results: [] });
  }

  const results = search(q);
  return NextResponse.json({ results });
}
