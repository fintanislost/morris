import { NextRequest, NextResponse } from "next/server";
import {
  importItemsFromCsv,
  autoDetectMapping,
} from "@/server/import-export";

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    const mappingJson = formData.get("mapping");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No CSV file provided" }, { status: 400 });
    }

    const csvText = await file.text();

    // Parse mapping or auto-detect
    let mapping: Record<string, string>;
    if (mappingJson && typeof mappingJson === "string") {
      mapping = JSON.parse(mappingJson);
    } else {
      // Auto-detect from headers
      const firstLine = csvText.split("\n")[0];
      const headers = firstLine.split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
      mapping = autoDetectMapping(headers);
    }

    const result = await importItemsFromCsv(csvText, mapping);
    return NextResponse.json(result);
  }

  return NextResponse.json(
    { error: "Expected multipart/form-data with a CSV file" },
    { status: 400 },
  );
}
