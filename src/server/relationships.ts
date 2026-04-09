import { db } from "@/lib/db";
import { itemRelationship, item } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import type { CreateRelationshipInput } from "@/lib/validations/relationship";

const DEFAULT_USER_ID = "user_default";

export function addRelationship(
  sourceItemId: string,
  input: CreateRelationshipInput,
) {
  // Verify both items exist and belong to user
  const source = db
    .select({ id: item.id })
    .from(item)
    .where(and(eq(item.id, sourceItemId), eq(item.userId, DEFAULT_USER_ID)))
    .get();

  const target = db
    .select({ id: item.id })
    .from(item)
    .where(
      and(eq(item.id, input.targetItemId), eq(item.userId, DEFAULT_USER_ID)),
    )
    .get();

  if (!source || !target) return null;

  if (sourceItemId === input.targetItemId) {
    return { error: "Cannot create relationship to self" };
  }

  const id = `rel_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

  try {
    db.insert(itemRelationship)
      .values({
        id,
        sourceItemId,
        targetItemId: input.targetItemId,
        relationshipType: input.relationshipType,
        isBidirectional: true,
      })
      .run();
  } catch (e: any) {
    if (e.message?.includes("UNIQUE constraint")) {
      return { error: "This relationship already exists" };
    }
    throw e;
  }

  return db
    .select()
    .from(itemRelationship)
    .where(eq(itemRelationship.id, id))
    .get()!;
}

export function deleteRelationship(id: string): boolean {
  const result = db
    .delete(itemRelationship)
    .where(eq(itemRelationship.id, id))
    .run();

  return result.changes > 0;
}
