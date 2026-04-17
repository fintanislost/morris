import { db } from "@/lib/db";
import { item, sentimentEntry, storageLocation } from "@/lib/db/schema";
import { and, eq, isNotNull, ne, sql } from "drizzle-orm";
import { fuzzyScore } from "@/lib/fuzzy-match";

const DEFAULT_USER_ID = "user_default";

export const SUGGEST_FIELDS = [
  "brand",
  "productLine",
  "colorFamily",
  "colorName",
  "quantityUnit",
  "themeTag",
  "occasionTag",
  "sentiment",
  "locationName",
] as const;

export type SuggestField = (typeof SUGGEST_FIELDS)[number];

function columnFor(field: SuggestField) {
  switch (field) {
    case "brand":
      return item.brand;
    case "productLine":
      return item.productLine;
    case "colorFamily":
      return item.colorFamily;
    case "colorName":
      return item.colorName;
    case "quantityUnit":
      return item.quantityUnit;
    default:
      throw new Error(`columnFor: no item column for field "${field}"`);
  }
}

export type Suggestion = {
  value: string;
  count: number;
  score?: number;
};

/**
 * Pure ranking logic — exported for unit tests. Given a set of distinct
 * values (already loaded from storage) and an optional query string,
 * return the best matches.
 *
 * - No query: sort by usage frequency, then alphabetical.
 * - With query: fuzzy-score each candidate; prefix/substring matches get
 *   a floor so early keystrokes feel responsive. Values under a minimum
 *   score are dropped.
 */
export function rankSuggestions(
  candidates: { value: string; count: number }[],
  q: string | undefined,
  limit: number,
  minScore = 0.3,
): Suggestion[] {
  const query = q?.trim();
  if (!query) {
    return [...candidates]
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
      .slice(0, limit);
  }

  const qLower = query.toLowerCase();
  const scored = candidates
    .map((c) => {
      const valLower = c.value.toLowerCase();
      const startsWith = valLower.startsWith(qLower) ? 1 : 0;
      const contains = !startsWith && valLower.includes(qLower) ? 0.8 : 0;
      const fuzzy = fuzzyScore(qLower, valLower);
      return { ...c, score: Math.max(startsWith, contains, fuzzy) };
    })
    .filter((s) => (s.score ?? 0) >= minScore);

  scored.sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.count - a.count);
  return scored.slice(0, limit);
}

/**
 * Expand a JSON-array column on item (e.g. theme_tags, occasion_tags) into
 * (value, count) candidates. Uses raw SQL with json_each because Drizzle
 * doesn't model that table-valued function directly. Column name is a closed
 * enum, not user input; parameters are bound for user id.
 */
function tagCandidates(
  column: "theme_tags" | "occasion_tags",
): { value: string; count: number }[] {
  const sqlText = `
    SELECT value, COUNT(*) AS count
    FROM item, json_each(item.${column})
    WHERE item.user_id = ?
      AND item.is_archived = 0
      AND TRIM(value) <> ''
    GROUP BY value
  `;
  return db.$client.prepare(sqlText).all(DEFAULT_USER_ID) as {
    value: string;
    count: number;
  }[];
}

/**
 * Distinct sentiment text across the user's non-archived items, counted by
 * total usages. Joins sentimentEntry → item to scope to this user.
 */
function sentimentCandidates(): { value: string; count: number }[] {
  const rows = db
    .select({
      value: sentimentEntry.textOriginal,
      count: sql<number>`count(*)`.as("count"),
    })
    .from(sentimentEntry)
    .innerJoin(item, eq(item.id, sentimentEntry.itemId))
    .where(
      and(
        eq(item.userId, DEFAULT_USER_ID),
        eq(item.isArchived, false),
        ne(sentimentEntry.textOriginal, ""),
      ),
    )
    .groupBy(sentimentEntry.textOriginal)
    .all();
  return rows.map((r) => ({ value: r.value, count: r.count }));
}

/**
 * Distinct storage-location names for this user.
 */
function locationCandidates(): { value: string; count: number }[] {
  const rows = db
    .select({
      value: storageLocation.name,
      count: sql<number>`count(${item.id})`.as("count"),
    })
    .from(storageLocation)
    .leftJoin(
      item,
      and(
        eq(item.storageLocationId, storageLocation.id),
        eq(item.isArchived, false),
      ),
    )
    .where(eq(storageLocation.userId, DEFAULT_USER_ID))
    .groupBy(storageLocation.name)
    .all();
  return rows.map((r) => ({ value: r.value, count: r.count }));
}

/**
 * Return distinct, non-null, non-blank values for `field` across the user's
 * non-archived items, ranked against an optional query.
 */
export function suggestValues(
  field: SuggestField,
  q: string | undefined,
  limit = 10,
): Suggestion[] {
  let candidates: { value: string; count: number }[];

  switch (field) {
    case "themeTag":
      candidates = tagCandidates("theme_tags");
      break;
    case "occasionTag":
      candidates = tagCandidates("occasion_tags");
      break;
    case "sentiment":
      candidates = sentimentCandidates();
      break;
    case "locationName":
      candidates = locationCandidates();
      break;
    default: {
      const col = columnFor(field);
      const rows = db
        .select({
          value: col,
          count: sql<number>`count(*)`.as("count"),
        })
        .from(item)
        .where(
          and(
            eq(item.userId, DEFAULT_USER_ID),
            eq(item.isArchived, false),
            isNotNull(col),
            ne(col, ""),
          ),
        )
        .groupBy(col)
        .all();
      candidates = rows
        .filter((r): r is { value: string; count: number } => r.value != null)
        .map((r) => ({ value: r.value, count: r.count }));
    }
  }

  return rankSuggestions(candidates, q, limit);
}
