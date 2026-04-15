import { db } from "@/lib/db";
import { colorPalette, item, type ColorPalette } from "@/lib/db/schema";
import { eq, and, or, like } from "drizzle-orm";
import type {
  CreatePaletteInput,
  UpdatePaletteInput,
  ColorEntry,
} from "@/lib/validations/palette";

const DEFAULT_USER_ID = "user_default";

export type PaletteWithMatches = ColorPalette & {
  parsedColors: ColorEntry[];
  matchingItemCount: number;
};

export function listPalettes(): PaletteWithMatches[] {
  const rows = db
    .select()
    .from(colorPalette)
    .where(eq(colorPalette.userId, DEFAULT_USER_ID))
    .orderBy(colorPalette.name)
    .all();

  return rows.map(enrichPalette);
}

export function getPalette(id: string): PaletteWithMatches | null {
  const row = db
    .select()
    .from(colorPalette)
    .where(
      and(eq(colorPalette.id, id), eq(colorPalette.userId, DEFAULT_USER_ID)),
    )
    .get();

  if (!row) return null;
  return enrichPalette(row);
}

export function createPalette(input: CreatePaletteInput): PaletteWithMatches {
  const id = `pal_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(colorPalette)
    .values({
      id,
      userId: DEFAULT_USER_ID,
      name: input.name,
      description: input.description ?? null,
      colors: JSON.stringify(input.colors),
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getPalette(id)!;
}

export function updatePalette(
  id: string,
  input: UpdatePaletteInput,
): PaletteWithMatches | null {
  const existing = getPalette(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: now };

  if (input.name !== undefined) updates.name = input.name;
  if (input.description !== undefined)
    updates.description = input.description ?? null;
  if (input.colors !== undefined) updates.colors = JSON.stringify(input.colors);

  db.update(colorPalette).set(updates).where(eq(colorPalette.id, id)).run();
  return getPalette(id)!;
}

export function deletePalette(id: string): boolean {
  const result = db
    .delete(colorPalette)
    .where(
      and(eq(colorPalette.id, id), eq(colorPalette.userId, DEFAULT_USER_ID)),
    )
    .run();
  return result.changes > 0;
}

export function getMatchingItems(paletteId: string) {
  const palette = getPalette(paletteId);
  if (!palette) return [];

  const colors = palette.parsedColors;
  if (colors.length === 0) return [];

  const conditions = colors.map((c) =>
    c.name
      ? or(
          like(item.colorFamily, `%${c.family}%`),
          like(item.colorName, `%${c.name}%`),
        )
      : like(item.colorFamily, `%${c.family}%`),
  );

  return db
    .select({
      id: item.id,
      name: item.name,
      itemType: item.itemType,
      brand: item.brand,
      colorFamily: item.colorFamily,
      colorName: item.colorName,
    })
    .from(item)
    .where(
      and(
        eq(item.userId, DEFAULT_USER_ID),
        eq(item.isArchived, false),
        or(...conditions.filter(Boolean) as any),
      ),
    )
    .all();
}

function enrichPalette(row: ColorPalette): PaletteWithMatches {
  const parsedColors = JSON.parse(row.colors || "[]") as ColorEntry[];

  // Count matching items
  let matchingItemCount = 0;
  if (parsedColors.length > 0) {
    const conditions = parsedColors.map((c) =>
      c.name
        ? or(
            like(item.colorFamily, `%${c.family}%`),
            like(item.colorName, `%${c.name}%`),
          )
        : like(item.colorFamily, `%${c.family}%`),
    );

    matchingItemCount = db
      .select({ id: item.id })
      .from(item)
      .where(
        and(
          eq(item.userId, DEFAULT_USER_ID),
          eq(item.isArchived, false),
          or(...conditions.filter(Boolean) as any),
        ),
      )
      .all().length;
  }

  return { ...row, parsedColors, matchingItemCount };
}
