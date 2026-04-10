import { NextResponse } from "next/server";
import { exportItemsCsv } from "@/server/import-export";

export function GET() {
  const csv = exportItemsCsv();

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="morris-items.csv"',
    },
  });
}
