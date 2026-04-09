import { db } from "@/lib/db";
import { sentimentEntry, item } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import {
  normalizeSentiment,
  type CreateSentimentInput,
} from "@/lib/validations/sentiment";

const DEFAULT_USER_ID = "user_default";

export function addSentiment(itemId: string, input: CreateSentimentInput) {
  // Verify item exists and belongs to user
  const row = db
    .select({ id: item.id })
    .from(item)
    .where(and(eq(item.id, itemId), eq(item.userId, DEFAULT_USER_ID)))
    .get();

  if (!row) return null;

  const id = `sent_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

  db.insert(sentimentEntry)
    .values({
      id,
      itemId,
      textOriginal: input.text,
      textNormalized: normalizeSentiment(input.text),
      category: input.category ?? null,
    })
    .run();

  return db
    .select()
    .from(sentimentEntry)
    .where(eq(sentimentEntry.id, id))
    .get()!;
}

export function deleteSentiment(id: string): boolean {
  const result = db
    .delete(sentimentEntry)
    .where(eq(sentimentEntry.id, id))
    .run();

  return result.changes > 0;
}

export function getSentimentsForItem(itemId: string) {
  return db
    .select()
    .from(sentimentEntry)
    .where(eq(sentimentEntry.itemId, itemId))
    .all();
}
