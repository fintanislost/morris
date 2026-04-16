import { db } from "@/lib/db";
import {
  projectTemplate,
  projectTemplateItem,
  item,
  project,
  projectItem,
  type ProjectTemplate,
  type ProjectTemplateItem,
} from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import type {
  CreateTemplateInput,
  UpdateTemplateInput,
  AddTemplateItemInput,
} from "@/lib/validations/template";

const DEFAULT_USER_ID = "user_default";

export type TemplateItemWithDetails = ProjectTemplateItem & {
  item: { id: string; name: string; itemType: string; brand: string | null };
};

export type TemplateWithItems = ProjectTemplate & {
  items: TemplateItemWithDetails[];
};

// ── List ───────────────────────────────────────────────────────

export function listTemplates(): TemplateWithItems[] {
  const rows = db
    .select()
    .from(projectTemplate)
    .where(eq(projectTemplate.userId, DEFAULT_USER_ID))
    .orderBy(projectTemplate.name)
    .all();

  return rows.map(enrichTemplate);
}

// ── Get ────────────────────────────────────────────────────────

export function getTemplate(id: string): TemplateWithItems | null {
  const row = db
    .select()
    .from(projectTemplate)
    .where(
      and(
        eq(projectTemplate.id, id),
        eq(projectTemplate.userId, DEFAULT_USER_ID),
      ),
    )
    .get();

  if (!row) return null;
  return enrichTemplate(row);
}

// ── Create ─────────────────────────────────────────────────────

export function createTemplate(
  input: CreateTemplateInput,
): TemplateWithItems {
  const id = `tmpl_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(projectTemplate)
    .values({
      id,
      userId: DEFAULT_USER_ID,
      name: input.name,
      description: input.description ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getTemplate(id)!;
}

// ── Update ─────────────────────────────────────────────────────

export function updateTemplate(
  id: string,
  input: UpdateTemplateInput,
): TemplateWithItems | null {
  const existing = getTemplate(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updatedAt: now };
  if (input.name !== undefined) updates.name = input.name;
  if (input.description !== undefined)
    updates.description = input.description ?? null;

  db.update(projectTemplate)
    .set(updates)
    .where(eq(projectTemplate.id, id))
    .run();

  return getTemplate(id)!;
}

// ── Delete ─────────────────────────────────────────────────────

export function deleteTemplate(id: string): boolean {
  const result = db
    .delete(projectTemplate)
    .where(
      and(
        eq(projectTemplate.id, id),
        eq(projectTemplate.userId, DEFAULT_USER_ID),
      ),
    )
    .run();
  return result.changes > 0;
}

// ── Add item to template ───────────────────────────────────────

export function addTemplateItem(
  templateId: string,
  input: AddTemplateItemInput,
): TemplateItemWithDetails | null {
  const tmpl = getTemplate(templateId);
  if (!tmpl) return null;

  const itm = db
    .select({ id: item.id })
    .from(item)
    .where(eq(item.id, input.itemId))
    .get();
  if (!itm) return null;

  const id = `tmpi_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(projectTemplateItem)
    .values({
      id,
      templateId,
      itemId: input.itemId,
      role: input.role,
      quantityRequired: input.quantityRequired ?? null,
      quantityUnit: input.quantityUnit ?? null,
      note: input.note ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const row = db
    .select()
    .from(projectTemplateItem)
    .where(eq(projectTemplateItem.id, id))
    .get()!;

  return enrichTemplateItem(row);
}

// ── Remove item from template ──────────────────────────────────

export function removeTemplateItem(id: string): boolean {
  const result = db
    .delete(projectTemplateItem)
    .where(eq(projectTemplateItem.id, id))
    .run();
  return result.changes > 0;
}

// ── Save project as template ───────────────────────────────────

export function saveProjectAsTemplate(
  projectId: string,
  name: string,
): TemplateWithItems | null {
  const proj = db
    .select()
    .from(project)
    .where(
      and(eq(project.id, projectId), eq(project.userId, DEFAULT_USER_ID)),
    )
    .get();
  if (!proj) return null;

  const tmpl = createTemplate({ name, description: `From project: ${proj.title}` });

  // Copy project items to template
  const pItems = db
    .select()
    .from(projectItem)
    .where(eq(projectItem.projectId, projectId))
    .all();

  const now = new Date().toISOString();
  for (const pi of pItems) {
    const id = `tmpi_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    db.insert(projectTemplateItem)
      .values({
        id,
        templateId: tmpl.id,
        itemId: pi.itemId,
        role: pi.role,
        quantityRequired: pi.quantityRequired,
        quantityUnit: pi.quantityUnit,
        note: pi.note,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  return getTemplate(tmpl.id)!;
}

// ── Instantiate: create project from template ──────────────────

export function instantiateTemplate(templateId: string): string | null {
  const tmpl = getTemplate(templateId);
  if (!tmpl) return null;

  const projId = `prj_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const now = new Date().toISOString();

  db.insert(project)
    .values({
      id: projId,
      userId: DEFAULT_USER_ID,
      title: `${tmpl.name}`,
      status: "planned",
      notes: tmpl.description ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  for (const ti of tmpl.items) {
    const piId = `pi_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    db.insert(projectItem)
      .values({
        id: piId,
        projectId: projId,
        itemId: ti.itemId,
        role: ti.role,
        quantityRequired: ti.quantityRequired,
        quantityUnit: ti.quantityUnit,
        quantityReserved: 0,
        note: ti.note,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  return projId;
}

// ── Enrichment ─────────────────────────────────────────────────

function enrichTemplate(row: ProjectTemplate): TemplateWithItems {
  const tiRows = db
    .select()
    .from(projectTemplateItem)
    .where(eq(projectTemplateItem.templateId, row.id))
    .all();

  return { ...row, items: tiRows.map(enrichTemplateItem) };
}

function enrichTemplateItem(
  row: ProjectTemplateItem,
): TemplateItemWithDetails {
  const itm = db
    .select({
      id: item.id,
      name: item.name,
      itemType: item.itemType,
      brand: item.brand,
    })
    .from(item)
    .where(eq(item.id, row.itemId))
    .get();

  return {
    ...row,
    item: itm ?? { id: row.itemId, name: "Unknown", itemType: "stamp_set", brand: null },
  };
}
