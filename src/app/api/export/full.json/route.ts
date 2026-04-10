import { NextResponse } from "next/server";
import { exportFullJson } from "@/server/import-export";

export function GET() {
  const data = exportFullJson();
  const json = JSON.stringify(data, null, 2);

  return new NextResponse(json, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="morris-backup.json"',
    },
  });
}
