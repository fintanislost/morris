import { db } from "@/lib/db";
import { storageLocation } from "@/lib/db/schema";
import { eq, and, isNull } from "drizzle-orm";
import type {
  CreateLocationInput,
  UpdateLocationInput,
} from "@/lib/validations/location";

const DEFAULT_USER_ID = "user_default";

export type LocationWithChildren = {
  id: string;
  name: string;
  note: string | null;
  labelCode: string | null;
  parentId: string | null;
  children: LocationWithChildren[];
};

export function listLocations(): LocationWithChildren[] {
  const all = db
    .select()
    .from(storageLocation)
    .where(eq(storageLocation.userId, DEFAULT_USER_ID))
    .orderBy(storageLocation.name)
    .all();

  return buildTree(all, null);
}

export function listLocationsFlatForSelect(): {
  id: string;
  name: string;
  parentId: string | null;
}[] {
  return db
    .select({
      id: storageLocation.id,
      name: storageLocation.name,
      parentId: storageLocation.parentId,
    })
    .from(storageLocation)
    .where(eq(storageLocation.userId, DEFAULT_USER_ID))
    .orderBy(storageLocation.name)
    .all();
}

export function createLocation(input: CreateLocationInput) {
  const id = `loc_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(storageLocation)
    .values({
      id,
      userId: DEFAULT_USER_ID,
      name: input.name,
      parentId: input.parentId ?? null,
      note: input.note ?? null,
      labelCode:
        input.labelCode ??
        `LOC-${crypto.randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase()}`,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return db
    .select()
    .from(storageLocation)
    .where(eq(storageLocation.id, id))
    .get()!;
}

export function updateLocation(id: string, input: UpdateLocationInput) {
  const existing = db
    .select()
    .from(storageLocation)
    .where(
      and(
        eq(storageLocation.id, id),
        eq(storageLocation.userId, DEFAULT_USER_ID),
      ),
    )
    .get();

  if (!existing) return null;

  const updates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  if (input.name !== undefined) updates.name = input.name;
  if (input.parentId !== undefined) updates.parentId = input.parentId ?? null;
  if (input.note !== undefined) updates.note = input.note ?? null;
  if (input.labelCode !== undefined)
    updates.labelCode = input.labelCode ?? null;

  db.update(storageLocation).set(updates).where(eq(storageLocation.id, id)).run();

  return db
    .select()
    .from(storageLocation)
    .where(eq(storageLocation.id, id))
    .get()!;
}

export function deleteLocation(id: string): boolean {
  const result = db
    .delete(storageLocation)
    .where(
      and(
        eq(storageLocation.id, id),
        eq(storageLocation.userId, DEFAULT_USER_ID),
      ),
    )
    .run();

  return result.changes > 0;
}

function buildTree(
  all: (typeof storageLocation.$inferSelect)[],
  parentId: string | null,
): LocationWithChildren[] {
  return all
    .filter((loc) => loc.parentId === parentId)
    .map((loc) => ({
      id: loc.id,
      name: loc.name,
      note: loc.note,
      labelCode: loc.labelCode,
      parentId: loc.parentId,
      children: buildTree(all, loc.id),
    }));
}
