import { db } from "@/lib/db";
import { fuzzyScore } from "@/lib/fuzzy-match";
import {
  item,
  storageLocation,
  shoppingListItem,
  projectItem,
  project,
  ITEM_TYPE_LABELS,
  type ItemType,
} from "@/lib/db/schema";
import { eq, and, like, or, ne, sql } from "drizzle-orm";

const DEFAULT_USER_ID = "user_default";

export type ShoppingCheckResult = {
  id: string;
  name: string;
  itemType: string;
  itemTypeLabel: string;
  brand: string | null;
  sku: string | null;
  barcode: string | null;
  thumbnailUrl: string | null;
  location: string | null;
  quantityOwned: number;
  quantityUnit: string;
  quantityAvailable: number;
  matchType: "exact_barcode" | "exact_sku" | "likely";
};

export type ShoppingCheckResponse = {
  exactMatches: ShoppingCheckResult[];
  likelyMatches: ShoppingCheckResult[];
  shoppingList: {
    id: string;
    label: string;
    desiredQuantity: number | null;
    quantityUnit: string | null;
    isPurchased: boolean;
    reason: string | null;
  }[];
};

export function checkShopping(params: {
  q?: string;
  barcode?: string;
  brand?: string;
  sku?: string;
}): ShoppingCheckResponse {
  const exactMatches: ShoppingCheckResult[] = [];
  const likelyMatches: ShoppingCheckResult[] = [];
  const seenIds = new Set<string>();

  // ── Exact barcode match ─────────────────────────────────────
  if (params.barcode) {
    const matches = db
      .select()
      .from(item)
      .where(
        and(
          eq(item.userId, DEFAULT_USER_ID),
          eq(item.isArchived, false),
          eq(item.barcode, params.barcode),
        ),
      )
      .all();

    for (const row of matches) {
      seenIds.add(row.id);
      exactMatches.push(enrichForShopping(row, "exact_barcode"));
    }
  }

  // ── Exact SKU + brand match ─────────────────────────────────
  if (params.sku) {
    const conditions = [
      eq(item.userId, DEFAULT_USER_ID),
      eq(item.isArchived, false),
      eq(item.sku, params.sku),
    ];
    if (params.brand) {
      conditions.push(like(item.brand, `%${params.brand}%`));
    }

    const matches = db
      .select()
      .from(item)
      .where(and(...conditions))
      .all()
      .filter((r) => !seenIds.has(r.id));

    for (const row of matches) {
      seenIds.add(row.id);
      exactMatches.push(enrichForShopping(row, "exact_sku"));
    }
  }

  // ── Likely matches (name/brand text search) ─────────────────
  if (params.q) {
    const pattern = `%${params.q.toLowerCase()}%`;
    const matches = db
      .select()
      .from(item)
      .where(
        and(
          eq(item.userId, DEFAULT_USER_ID),
          eq(item.isArchived, false),
          or(like(item.name, pattern), like(item.brand, pattern)),
        ),
      )
      .all()
      .filter((r) => !seenIds.has(r.id));

    for (const row of matches) {
      seenIds.add(row.id);
      likelyMatches.push(enrichForShopping(row, "likely"));
    }

    // ── Fuzzy matches (trigram + Levenshtein) ───────────────────
    const allItems = db
      .select()
      .from(item)
      .where(
        and(eq(item.userId, DEFAULT_USER_ID), eq(item.isArchived, false)),
      )
      .all()
      .filter((r) => !seenIds.has(r.id));

    for (const row of allItems) {
      const score = fuzzyScore(params.q, row.name);
      if (score >= 0.4) {
        likelyMatches.push({
          ...enrichForShopping(row, "likely"),
          matchType: "likely",
        });
      }
    }
  }

  // ── Shopping list items ─────────────────────────────────────
  const shopList = db
    .select()
    .from(shoppingListItem)
    .where(
      and(
        eq(shoppingListItem.userId, DEFAULT_USER_ID),
        eq(shoppingListItem.isPurchased, false),
      ),
    )
    .all()
    .map((s) => ({
      id: s.id,
      label: s.label,
      desiredQuantity: s.desiredQuantity,
      quantityUnit: s.quantityUnit,
      isPurchased: s.isPurchased,
      reason: s.reason,
    }));

  return { exactMatches, likelyMatches, shoppingList: shopList };
}

function enrichForShopping(
  row: typeof item.$inferSelect,
  matchType: ShoppingCheckResult["matchType"],
): ShoppingCheckResult {
  // Get location name
  let locationName: string | null = null;
  if (row.storageLocationId) {
    const loc = db
      .select({ name: storageLocation.name })
      .from(storageLocation)
      .where(eq(storageLocation.id, row.storageLocationId))
      .get();
    locationName = loc?.name ?? null;
  }

  // Calculate available (owned - reserved across active projects)
  const reserved = db
    .select({
      total: sql<number>`coalesce(sum(${projectItem.quantityReserved}), 0)`,
    })
    .from(projectItem)
    .innerJoin(project, eq(projectItem.projectId, project.id))
    .where(
      and(
        eq(projectItem.itemId, row.id),
        ne(project.status, "archived"),
        ne(project.status, "done"),
      ),
    )
    .get();

  const available = Math.max(0, row.quantityOwned - (reserved?.total ?? 0));

  return {
    id: row.id,
    name: row.name,
    itemType: row.itemType,
    itemTypeLabel:
      ITEM_TYPE_LABELS[row.itemType as ItemType] ?? row.itemType,
    brand: row.brand,
    sku: row.sku,
    barcode: row.barcode,
    thumbnailUrl: row.primaryImageUrl,
    location: locationName,
    quantityOwned: row.quantityOwned,
    quantityUnit: row.quantityUnit,
    quantityAvailable: available,
    matchType,
  };
}
