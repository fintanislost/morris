import { db } from "@/lib/db";
import { item } from "@/lib/db/schema";
import { and, eq, isNotNull, ne, sql } from "drizzle-orm";
import { fuzzyScore } from "@/lib/fuzzy-match";

const DEFAULT_USER_ID = "user_default";

export const SUGGEST_FIELDS = [
  "brand",
  "productLine",
  "colorFamily",
  "colorName",
  "quantityUnit",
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
 * Return distinct, non-null, non-blank values for `field` across the user's
 * non-archived items, ranked against an optional query.
 */
export function suggestValues(
  field: SuggestField,
  q: string | undefined,
  limit = 10,
): Suggestion[] {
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

  const candidates = rows
    .filter((r): r is { value: string; count: number } => r.value != null)
    .map((r) => ({ value: r.value, count: r.count }));

  return rankSuggestions(candidates, q, limit);
}
