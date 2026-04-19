import { db } from "@/lib/db";
import {
  item,
  sentimentEntry,
  storageLocation,
  ITEM_TYPE_LABELS,
  type ItemType,
} from "@/lib/db/schema";
import { eq, and, like, or } from "drizzle-orm";
import { normalizeSentiment } from "@/lib/validations/sentiment";

const DEFAULT_USER_ID = "user_default";

export type MatchReason = {
  type:
    | "name"
    | "brand"
    | "product_line"
    | "sentiment"
    | "location"
    | "tag"
    | "color"
    | "notes"
    | "sku"
    | "barcode";
  field: string;
  value: string;
};

/**
 * Extract a ~80-char window around the first case-insensitive match so the
 * match chip stays readable even when the notes field is long. Adds a
 * leading/trailing ellipsis when the window is a substring of the original.
 */
function extractSnippet(text: string, query: string, windowSize = 80): string {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(query.toLowerCase());
  if (idx === -1) return text.length > windowSize ? `${text.slice(0, windowSize)}…` : text;
  const half = Math.floor((windowSize - query.length) / 2);
  const start = Math.max(0, idx - half);
  const end = Math.min(text.length, idx + query.length + half);
  const slice = text.slice(start, end);
  return `${start > 0 ? "…" : ""}${slice}${end < text.length ? "…" : ""}`;
}

export type SearchResult = {
  id: string;
  itemType: string;
  itemTypeLabel: string;
  name: string;
  brand: string | null;
  thumbnailUrl: string | null;
  location: string | null;
  matchReasons: MatchReason[];
};

export function search(
  query: string,
  filters?: { hasSentiments?: boolean },
): SearchResult[] {
  if (!query.trim()) return [];

  const normalizedQuery = query.toLowerCase().trim();
  const pattern = `%${normalizedQuery}%`;

  // 1. Find items matching by name, brand, product line, notes, sku, barcode
  const directMatches = db
    .select()
    .from(item)
    .where(
      and(
        eq(item.userId, DEFAULT_USER_ID),
        eq(item.isArchived, false),
        or(
          like(item.name, pattern),
          like(item.brand, pattern),
          like(item.productLine, pattern),
          like(item.notes, pattern),
          like(item.sku, pattern),
          like(item.barcode, pattern),
        ),
      ),
    )
    .all();

  // 2. Find items matching by sentiment text
  const sentimentMatches = db
    .select({
      itemId: sentimentEntry.itemId,
      textOriginal: sentimentEntry.textOriginal,
      textNormalized: sentimentEntry.textNormalized,
    })
    .from(sentimentEntry)
    .where(like(sentimentEntry.textNormalized, pattern))
    .all();

  const sentimentItemIds = new Set(sentimentMatches.map((s) => s.itemId));

  // Fetch items for sentiment matches that weren't in direct matches
  const directMatchIds = new Set(directMatches.map((i) => i.id));
  const additionalIds = [...sentimentItemIds].filter(
    (id) => !directMatchIds.has(id),
  );

  const sentimentItems =
    additionalIds.length > 0
      ? additionalIds
          .map((id) =>
            db
              .select()
              .from(item)
              .where(
                and(
                  eq(item.id, id),
                  eq(item.userId, DEFAULT_USER_ID),
                  eq(item.isArchived, false),
                ),
              )
              .get(),
          )
          .filter(Boolean)
      : [];

  // 3. Find items by location name
  const locationMatches = db
    .select({
      locationId: storageLocation.id,
      locationName: storageLocation.name,
    })
    .from(storageLocation)
    .where(
      and(
        eq(storageLocation.userId, DEFAULT_USER_ID),
        like(storageLocation.name, pattern),
      ),
    )
    .all();

  const locationItemMap = new Map<string, string>();
  for (const loc of locationMatches) {
    locationItemMap.set(loc.locationId, loc.locationName);
  }

  const locationItems =
    locationMatches.length > 0
      ? db
          .select()
          .from(item)
          .where(
            and(
              eq(item.userId, DEFAULT_USER_ID),
              eq(item.isArchived, false),
              or(
                ...locationMatches.map((l) =>
                  eq(item.storageLocationId, l.locationId),
                ),
              ),
            ),
          )
          .all()
          .filter((i) => !directMatchIds.has(i.id) && !sentimentItemIds.has(i.id))
      : [];

  // 4. Find items by tag (theme, occasion, card format stored as JSON arrays)
  const alreadyFoundIds = new Set([
    ...directMatchIds,
    ...sentimentItemIds,
    ...locationItems.map((i) => i.id),
  ]);

  const tagItems = db
    .select()
    .from(item)
    .where(
      and(
        eq(item.userId, DEFAULT_USER_ID),
        eq(item.isArchived, false),
        or(
          like(item.themeTags, pattern),
          like(item.occasionTags, pattern),
          like(item.cardFormatTags, pattern),
        ),
      ),
    )
    .all()
    .filter((i) => !alreadyFoundIds.has(i.id));

  // Build results with match reasons
  const allItems = [...directMatches, ...sentimentItems, ...locationItems, ...tagItems] as NonNullable<typeof directMatches[number]>[];
  const seen = new Set<string>();
  const results: SearchResult[] = [];

  for (const row of allItems) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);

    const matchReasons: MatchReason[] = [];

    // Check what matched
    if (row.name.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({ type: "name", field: "Name", value: row.name });
    }
    if (row.brand?.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({
        type: "brand",
        field: "Brand",
        value: row.brand,
      });
    }
    if (row.productLine?.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({
        type: "product_line",
        field: "Product Line",
        value: row.productLine,
      });
    }
    if (row.notes?.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({
        type: "notes",
        field: "Notes",
        value: extractSnippet(row.notes, normalizedQuery),
      });
    }
    if (row.sku?.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({ type: "sku", field: "SKU", value: row.sku });
    }
    if (row.barcode?.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({
        type: "barcode",
        field: "Barcode",
        value: row.barcode,
      });
    }

    // Sentiment matches
    const sentimentsForItem = sentimentMatches.filter(
      (s) => s.itemId === row.id,
    );
    for (const s of sentimentsForItem) {
      matchReasons.push({
        type: "sentiment",
        field: "Sentiment",
        value: s.textOriginal,
      });
    }

    // Location match
    if (
      row.storageLocationId &&
      locationItemMap.has(row.storageLocationId)
    ) {
      matchReasons.push({
        type: "location",
        field: "Location",
        value: locationItemMap.get(row.storageLocationId)!,
      });
    }

    // Tag matches
    const tags = [
      ...(JSON.parse(row.themeTags || "[]") as string[]),
      ...(JSON.parse(row.occasionTags || "[]") as string[]),
      ...(JSON.parse(row.cardFormatTags || "[]") as string[]),
    ];
    for (const tag of tags) {
      if (tag.toLowerCase().includes(normalizedQuery)) {
        matchReasons.push({ type: "tag", field: "Tag", value: tag });
      }
    }

    // Color match
    if (row.colorFamily?.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({
        type: "color",
        field: "Color Family",
        value: row.colorFamily,
      });
    }
    if (row.colorName?.toLowerCase().includes(normalizedQuery)) {
      matchReasons.push({
        type: "color",
        field: "Color",
        value: row.colorName,
      });
    }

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

    results.push({
      id: row.id,
      itemType: row.itemType,
      itemTypeLabel:
        ITEM_TYPE_LABELS[row.itemType as ItemType] ?? row.itemType,
      name: row.name,
      brand: row.brand,
      thumbnailUrl: row.primaryImageUrl,
      location: locationName,
      matchReasons,
    });
  }

  // Sort: sentiment matches first (most specific), then by match count
  results.sort((a, b) => {
    const aHasSentiment = a.matchReasons.some((r) => r.type === "sentiment");
    const bHasSentiment = b.matchReasons.some((r) => r.type === "sentiment");
    if (aHasSentiment && !bHasSentiment) return -1;
    if (!aHasSentiment && bHasSentiment) return 1;
    return b.matchReasons.length - a.matchReasons.length;
  });

  if (filters?.hasSentiments) {
    // Keep only items that have at least one sentiment entry
    const itemsWithSentiments = new Set(
      db
        .select({ itemId: sentimentEntry.itemId })
        .from(sentimentEntry)
        .all()
        .map((s) => s.itemId),
    );
    return results.filter((r) => itemsWithSentiments.has(r.id));
  }

  return results;
}
