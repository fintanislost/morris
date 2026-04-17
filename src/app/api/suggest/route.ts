import { NextRequest, NextResponse } from "next/server";
import { SUGGEST_FIELDS, suggestValues, type SuggestField } from "@/server/suggest";

function isSuggestField(v: string | null): v is SuggestField {
  return v != null && (SUGGEST_FIELDS as readonly string[]).includes(v);
}

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const field = params.get("field");
  if (!isSuggestField(field)) {
    return NextResponse.json(
      { error: `field must be one of: ${SUGGEST_FIELDS.join(", ")}` },
      { status: 400 },
    );
  }
  const q = params.get("q") ?? undefined;
  const limit = Number.parseInt(params.get("limit") ?? "10", 10) || 10;
  const suggestions = suggestValues(field, q, Math.min(limit, 50));
  return NextResponse.json({ suggestions });
}
