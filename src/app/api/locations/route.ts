import { NextRequest, NextResponse } from "next/server";
import { listLocations, createLocation } from "@/server/locations";
import { createLocationSchema } from "@/lib/validations/location";

export function GET() {
  const locations = listLocations();
  return NextResponse.json({ locations });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createLocationSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const created = createLocation(parsed.data);
  return NextResponse.json(created, { status: 201 });
}
