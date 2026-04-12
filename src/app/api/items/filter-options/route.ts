import { NextResponse } from "next/server";
import { getFilterOptions } from "@/server/items";

export function GET() {
  const options = getFilterOptions();
  return NextResponse.json(options);
}
