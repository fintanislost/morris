import { NextRequest, NextResponse } from "next/server";
import { checkShopping } from "@/server/shopping";

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  const q = params.get("q") ?? undefined;
  const barcode = params.get("barcode") ?? undefined;
  const brand = params.get("brand") ?? undefined;
  const sku = params.get("sku") ?? undefined;

  if (!q && !barcode && !sku) {
    return NextResponse.json({
      exactMatches: [],
      likelyMatches: [],
      shoppingList: [],
    });
  }

  const result = checkShopping({ q, barcode, brand, sku });
  return NextResponse.json(result);
}
