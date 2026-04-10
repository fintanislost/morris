import { db } from "@/lib/db";
import {
  project,
  projectItem,
  item,
  shoppingListItem,
  type Project,
  type ProjectItem,
} from "@/lib/db/schema";
import { eq, and, sql, ne } from "drizzle-orm";
import type {
  CreateProjectInput,
  UpdateProjectInput,
  CreateProjectItemInput,
  UpdateProjectItemInput,
} from "@/lib/validations/project";

const DEFAULT_USER_ID = "user_default";

// ── Types ──────────────────────────────────────────────────────

export type ProjectItemWithComputed = ProjectItem & {
  item: {
    id: string;
    name: string;
    itemType: string;
    brand: string | null;
    quantityOwned: number;
    quantityUnit: string;
  };
  available: number;
  missing: number;
};

export type ProjectWithItems = Project & {
  items: ProjectItemWithComputed[];
  shoppingList: {
    id: string;
    label: string;
    desiredQuantity: number | null;
    quantityUnit: string | null;
    reason: string | null;
    isPurchased: boolean;
  }[];
  totalItems: number;
  totalMissing: number;
};

// ── List ───────────────────────────────────────────────────────

export function listProjects(): ProjectWithItems[] {
  const rows = db
    .select()
    .from(project)
    .where(
      and(
        eq(project.userId, DEFAULT_USER_ID),
        ne(project.status, "archived"),
      ),
    )
    .orderBy(project.updatedAt)
    .all()
    .reverse();

  return rows.map(enrichProject);
}

// ── Get ────────────────────────────────────────────────────────

export function getProject(id: string): ProjectWithItems | null {
  const row = db
    .select()
    .from(project)
    .where(and(eq(project.id, id), eq(project.userId, DEFAULT_USER_ID)))
    .get();

  if (!row) return null;
  return enrichProject(row);
}

// ── Create ─────────────────────────────────────────────────────

export function createProject(input: CreateProjectInput): ProjectWithItems {
  const id = `prj_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(project)
    .values({
      id,
      userId: DEFAULT_USER_ID,
      title: input.title,
      status: input.status,
      occasion: input.occasion ?? null,
      cardFormat: input.cardFormat ?? null,
      dueDate: input.dueDate ?? null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getProject(id)!;
}

// ── Update ─────────────────────────────────────────────────────

export function updateProject(
  id: string,
  input: UpdateProjectInput,
): ProjectWithItems | null {
  const existing = getProject(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: now };

  if (input.title !== undefined) updates.title = input.title;
  if (input.status !== undefined) updates.status = input.status;
  if (input.occasion !== undefined) updates.occasion = input.occasion ?? null;
  if (input.cardFormat !== undefined)
    updates.cardFormat = input.cardFormat ?? null;
  if (input.dueDate !== undefined) updates.dueDate = input.dueDate ?? null;
  if (input.notes !== undefined) updates.notes = input.notes ?? null;

  db.update(project).set(updates).where(eq(project.id, id)).run();
  return getProject(id)!;
}

// ── Archive ────────────────────────────────────────────────────

export function archiveProject(id: string): boolean {
  const result = db
    .update(project)
    .set({ status: "archived", updatedAt: new Date().toISOString() })
    .where(and(eq(project.id, id), eq(project.userId, DEFAULT_USER_ID)))
    .run();

  return result.changes > 0;
}

// ── Attach item ────────────────────────────────────────────────

export function attachItem(
  projectId: string,
  input: CreateProjectItemInput,
): ProjectItemWithComputed | null {
  // Verify project exists
  const proj = db
    .select({ id: project.id })
    .from(project)
    .where(
      and(eq(project.id, projectId), eq(project.userId, DEFAULT_USER_ID)),
    )
    .get();
  if (!proj) return null;

  // Verify item exists
  const itm = db
    .select({ id: item.id })
    .from(item)
    .where(and(eq(item.id, input.itemId), eq(item.userId, DEFAULT_USER_ID)))
    .get();
  if (!itm) return null;

  const id = `pi_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(projectItem)
    .values({
      id,
      projectId,
      itemId: input.itemId,
      role: input.role,
      quantityRequired: input.quantityRequired ?? null,
      quantityUnit: input.quantityUnit ?? null,
      quantityReserved: input.quantityReserved,
      note: input.note ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  // Touch project updated_at
  db.update(project)
    .set({ updatedAt: now })
    .where(eq(project.id, projectId))
    .run();

  const row = db
    .select()
    .from(projectItem)
    .where(eq(projectItem.id, id))
    .get()!;

  return enrichProjectItem(row);
}

// ── Update project item ────────────────────────────────────────

export function updateProjectItem(
  id: string,
  input: UpdateProjectItemInput,
): ProjectItemWithComputed | null {
  const existing = db
    .select()
    .from(projectItem)
    .where(eq(projectItem.id, id))
    .get();
  if (!existing) return null;

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: now };

  if (input.role !== undefined) updates.role = input.role;
  if (input.quantityRequired !== undefined)
    updates.quantityRequired = input.quantityRequired;
  if (input.quantityUnit !== undefined)
    updates.quantityUnit = input.quantityUnit ?? null;
  if (input.quantityReserved !== undefined)
    updates.quantityReserved = input.quantityReserved;
  if (input.note !== undefined) updates.note = input.note ?? null;

  db.update(projectItem).set(updates).where(eq(projectItem.id, id)).run();

  // Touch project updated_at
  db.update(project)
    .set({ updatedAt: now })
    .where(eq(project.id, existing.projectId))
    .run();

  const row = db
    .select()
    .from(projectItem)
    .where(eq(projectItem.id, id))
    .get()!;

  return enrichProjectItem(row);
}

// ── Remove project item ────────────────────────────────────────

export function removeProjectItem(id: string): boolean {
  const existing = db
    .select()
    .from(projectItem)
    .where(eq(projectItem.id, id))
    .get();

  if (!existing) return false;

  db.delete(projectItem).where(eq(projectItem.id, id)).run();

  // Touch project updated_at
  db.update(project)
    .set({ updatedAt: new Date().toISOString() })
    .where(eq(project.id, existing.projectId))
    .run();

  return true;
}

// ── Generate shopping list ─────────────────────────────────────

export function generateShoppingList(projectId: string): number {
  const proj = getProject(projectId);
  if (!proj) return 0;

  // Delete existing shopping list items for this project
  db.delete(shoppingListItem)
    .where(eq(shoppingListItem.projectId, projectId))
    .run();

  let count = 0;
  const now = new Date().toISOString();

  for (const pi of proj.items) {
    if (pi.missing > 0) {
      const id = `sli_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

      db.insert(shoppingListItem)
        .values({
          id,
          userId: DEFAULT_USER_ID,
          projectId,
          itemId: pi.itemId,
          label: pi.item.name,
          desiredQuantity: pi.missing,
          quantityUnit: pi.quantityUnit ?? pi.item.quantityUnit,
          reason: `Need ${pi.quantityRequired} ${pi.quantityUnit ?? pi.item.quantityUnit}, only ${pi.available} available`,
          createdAt: now,
          updatedAt: now,
        })
        .run();
      count++;
    }
  }

  return count;
}

// ── Shopping list CRUD ─────────────────────────────────────────

export function getShoppingList(projectId?: string) {
  const conditions = [eq(shoppingListItem.userId, DEFAULT_USER_ID)];
  if (projectId) {
    conditions.push(eq(shoppingListItem.projectId, projectId));
  }

  return db
    .select()
    .from(shoppingListItem)
    .where(and(...conditions))
    .orderBy(shoppingListItem.createdAt)
    .all();
}

export function updateShoppingListItem(
  id: string,
  updates: { isPurchased?: boolean; desiredQuantity?: number },
): boolean {
  const result = db
    .update(shoppingListItem)
    .set({
      ...updates,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(shoppingListItem.id, id))
    .run();

  return result.changes > 0;
}

export function deleteShoppingListItem(id: string): boolean {
  const result = db
    .delete(shoppingListItem)
    .where(eq(shoppingListItem.id, id))
    .run();

  return result.changes > 0;
}

// ── Enrichment ─────────────────────────────────────────────────

function enrichProject(row: Project): ProjectWithItems {
  const piRows = db
    .select()
    .from(projectItem)
    .where(eq(projectItem.projectId, row.id))
    .all();

  const items = piRows.map(enrichProjectItem);

  const shopList = db
    .select()
    .from(shoppingListItem)
    .where(eq(shoppingListItem.projectId, row.id))
    .all()
    .map((s) => ({
      id: s.id,
      label: s.label,
      desiredQuantity: s.desiredQuantity,
      quantityUnit: s.quantityUnit,
      reason: s.reason,
      isPurchased: s.isPurchased,
    }));

  const totalMissing = items.filter((i) => i.missing > 0).length;

  return {
    ...row,
    items,
    shoppingList: shopList,
    totalItems: items.length,
    totalMissing,
  };
}

function enrichProjectItem(row: ProjectItem): ProjectItemWithComputed {
  const itm = db
    .select({
      id: item.id,
      name: item.name,
      itemType: item.itemType,
      brand: item.brand,
      quantityOwned: item.quantityOwned,
      quantityUnit: item.quantityUnit,
    })
    .from(item)
    .where(eq(item.id, row.itemId))
    .get();

  // Sum reserved quantity for this item across ALL active projects
  const totalReserved = db
    .select({ total: sql<number>`coalesce(sum(${projectItem.quantityReserved}), 0)` })
    .from(projectItem)
    .innerJoin(project, eq(projectItem.projectId, project.id))
    .where(
      and(
        eq(projectItem.itemId, row.itemId),
        ne(project.status, "archived"),
        ne(project.status, "done"),
      ),
    )
    .get();

  const owned = itm?.quantityOwned ?? 0;
  const reserved = totalReserved?.total ?? 0;
  const available = Math.max(0, owned - reserved);
  const required = row.quantityRequired ?? 0;
  const missing = Math.max(0, required - available);

  return {
    ...row,
    item: itm ?? {
      id: row.itemId,
      name: "Unknown",
      itemType: "stamp_set",
      brand: null,
      quantityOwned: 0,
      quantityUnit: "each",
    },
    available,
    missing,
  };
}
