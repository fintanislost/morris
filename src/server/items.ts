import { db } from "@/lib/db";
import {
  item,
  sentimentEntry,
  itemRelationship,
  storageLocation,
  type Item,
} from "@/lib/db/schema";
import { eq, and, sql, exists } from "drizzle-orm";
import type { CreateItemInput, UpdateItemInput } from "@/lib/validations/item";

const DEFAULT_USER_ID = "user_default";

export type ItemWithRelations = Item & {
  location: { id: string; name: string } | null;
  sentiments: { id: string; textOriginal: string; category: string | null }[];
  relatedItems: {
    id: string;
    relationshipType: string;
    item: { id: string; name: string; itemType: string; brand: string | null };
  }[];
};

export function listItems(filters?: {
  itemType?: string;
  brand?: string;
  locationId?: string;
  hasSentiments?: boolean;
}): ItemWithRelations[] {
  const conditions = [
    eq(item.userId, DEFAULT_USER_ID),
    eq(item.isArchived, false),
  ];

  if (filters?.itemType) {
    conditions.push(eq(item.itemType, filters.itemType));
  }
  if (filters?.brand) {
    conditions.push(eq(item.brand, filters.brand));
  }
  if (filters?.locationId) {
    conditions.push(eq(item.storageLocationId, filters.locationId));
  }
  if (filters?.hasSentiments) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(sentimentEntry)
          .where(eq(sentimentEntry.itemId, item.id)),
      ),
    );
  }

  const items = db
    .select()
    .from(item)
    .where(and(...conditions))
    .orderBy(item.name)
    .all();

  return items.map((i) => enrichItem(i));
}

export function getItem(id: string): ItemWithRelations | null {
  const row = db
    .select()
    .from(item)
    .where(and(eq(item.id, id), eq(item.userId, DEFAULT_USER_ID)))
    .get();

  if (!row) return null;
  return enrichItem(row);
}

export function createItem(input: CreateItemInput): ItemWithRelations {
  const id = `itm_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(item)
    .values({
      id,
      userId: DEFAULT_USER_ID,
      itemType: input.itemType,
      name: input.name,
      brand: input.brand ?? null,
      productLine: input.productLine ?? null,
      sku: input.sku ?? null,
      barcode: input.barcode ?? null,
      description: input.description ?? null,
      notes: input.notes ?? null,
      primaryImageUrl: input.primaryImageUrl || null,
      storageLocationId: input.storageLocationId ?? null,
      quantityMode: input.quantityMode,
      quantityOwned: input.quantityOwned,
      quantityUnit: input.quantityUnit,
      colorFamily: input.colorFamily ?? null,
      colorName: input.colorName ?? null,
      themeTags: JSON.stringify(input.themeTags),
      occasionTags: JSON.stringify(input.occasionTags),
      cardFormatTags: JSON.stringify(input.cardFormatTags),
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getItem(id)!;
}

export function updateItem(
  id: string,
  input: UpdateItemInput,
): ItemWithRelations | null {
  const existing = getItem(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: now };

  if (input.itemType !== undefined) updates.itemType = input.itemType;
  if (input.name !== undefined) updates.name = input.name;
  if (input.brand !== undefined) updates.brand = input.brand ?? null;
  if (input.productLine !== undefined)
    updates.productLine = input.productLine ?? null;
  if (input.sku !== undefined) updates.sku = input.sku ?? null;
  if (input.barcode !== undefined) updates.barcode = input.barcode ?? null;
  if (input.description !== undefined)
    updates.description = input.description ?? null;
  if (input.notes !== undefined) updates.notes = input.notes ?? null;
  if (input.primaryImageUrl !== undefined)
    updates.primaryImageUrl = input.primaryImageUrl || null;
  if (input.storageLocationId !== undefined)
    updates.storageLocationId = input.storageLocationId ?? null;
  if (input.quantityMode !== undefined)
    updates.quantityMode = input.quantityMode;
  if (input.quantityOwned !== undefined)
    updates.quantityOwned = input.quantityOwned;
  if (input.quantityUnit !== undefined)
    updates.quantityUnit = input.quantityUnit;
  if (input.colorFamily !== undefined)
    updates.colorFamily = input.colorFamily ?? null;
  if (input.colorName !== undefined) updates.colorName = input.colorName ?? null;
  if (input.themeTags !== undefined)
    updates.themeTags = JSON.stringify(input.themeTags);
  if (input.occasionTags !== undefined)
    updates.occasionTags = JSON.stringify(input.occasionTags);
  if (input.cardFormatTags !== undefined)
    updates.cardFormatTags = JSON.stringify(input.cardFormatTags);

  db.update(item).set(updates).where(eq(item.id, id)).run();

  return getItem(id)!;
}

export function archiveItem(id: string): boolean {
  const result = db
    .update(item)
    .set({ isArchived: true, updatedAt: new Date().toISOString() })
    .where(and(eq(item.id, id), eq(item.userId, DEFAULT_USER_ID)))
    .run();

  return result.changes > 0;
}

function enrichItem(row: Item): ItemWithRelations {
  const loc = row.storageLocationId
    ? db
        .select({ id: storageLocation.id, name: storageLocation.name })
        .from(storageLocation)
        .where(eq(storageLocation.id, row.storageLocationId))
        .get() ?? null
    : null;

  const sentiments = db
    .select({
      id: sentimentEntry.id,
      textOriginal: sentimentEntry.textOriginal,
      category: sentimentEntry.category,
    })
    .from(sentimentEntry)
    .where(eq(sentimentEntry.itemId, row.id))
    .all();

  // Get relationships where this item is source
  const outgoing = db
    .select({
      id: itemRelationship.id,
      relationshipType: itemRelationship.relationshipType,
      targetId: itemRelationship.targetItemId,
    })
    .from(itemRelationship)
    .where(eq(itemRelationship.sourceItemId, row.id))
    .all();

  // Get bidirectional relationships where this item is target
  const incoming = db
    .select({
      id: itemRelationship.id,
      relationshipType: itemRelationship.relationshipType,
      sourceId: itemRelationship.sourceItemId,
    })
    .from(itemRelationship)
    .where(
      and(
        eq(itemRelationship.targetItemId, row.id),
        eq(itemRelationship.isBidirectional, true),
      ),
    )
    .all();

  const relatedItems = [
    ...outgoing.map((r) => {
      const related = db
        .select({
          id: item.id,
          name: item.name,
          itemType: item.itemType,
          brand: item.brand,
        })
        .from(item)
        .where(eq(item.id, r.targetId))
        .get();
      return {
        id: r.id,
        relationshipType: r.relationshipType,
        item: related ?? { id: r.targetId, name: "Unknown", itemType: "stamp_set", brand: null },
      };
    }),
    ...incoming.map((r) => {
      const related = db
        .select({
          id: item.id,
          name: item.name,
          itemType: item.itemType,
          brand: item.brand,
        })
        .from(item)
        .where(eq(item.id, r.sourceId))
        .get();
      return {
        id: r.id,
        relationshipType: r.relationshipType,
        item: related ?? { id: r.sourceId, name: "Unknown", itemType: "stamp_set", brand: null },
      };
    }),
  ];

  return { ...row, location: loc, sentiments, relatedItems };
}
