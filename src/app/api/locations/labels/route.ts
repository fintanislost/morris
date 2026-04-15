import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { storageLocation, item } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { generateLocationQR } from "@/lib/qr/generate-qr";

const DEFAULT_USER_ID = "user_default";

export async function GET(request: NextRequest) {
  const baseUrl =
    request.headers.get("x-forwarded-proto") && request.headers.get("host")
      ? `${request.headers.get("x-forwarded-proto")}://${request.headers.get("host")}`
      : "http://localhost:3000";

  const locations = db
    .select()
    .from(storageLocation)
    .where(eq(storageLocation.userId, DEFAULT_USER_ID))
    .orderBy(storageLocation.name)
    .all();

  const labels = await Promise.all(
    locations.map(async (loc) => {
      const itemCount = db
        .select({ id: item.id })
        .from(item)
        .where(
          and(
            eq(item.storageLocationId, loc.id),
            eq(item.isArchived, false),
          ),
        )
        .all().length;

      const qrDataUrl = await generateLocationQR(loc.id, baseUrl);

      return {
        id: loc.id,
        name: loc.name,
        labelCode: loc.labelCode,
        qrDataUrl,
        itemCount,
      };
    }),
  );

  return NextResponse.json({ labels });
}
