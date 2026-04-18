import Papa from "papaparse";
import { db } from "@/lib/db";
import {
  item,
  sentimentEntry,
  itemRelationship,
  storageLocation,
  project,
  projectItem,
  shoppingListItem,
  ITEM_TYPES,
  type ItemType,
} from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { createItemSchema } from "@/lib/validations/item";
import { normalizeSentiment } from "@/lib/validations/sentiment";
import {
  decodeDataUriToUploads,
  fetchImageToUploads,
} from "./uploads";

const DEFAULT_USER_ID = "user_default";

// ── Auto-detect column mapping ─────────────────────────────────

const COLUMN_ALIASES: Record<string, string[]> = {
  name: ["name", "item name", "product name", "title", "item"],
  itemType: ["item type", "type", "category", "item_type", "itemtype"],
  brand: ["brand", "manufacturer", "maker", "company"],
  productLine: ["product line", "line", "collection", "product_line"],
  sku: ["sku", "item number", "product number", "item_number"],
  barcode: ["barcode", "upc", "ean", "isbn"],
  notes: ["notes", "note", "description", "comments"],
  colorFamily: ["color family", "color_family", "colorfamily", "color"],
  colorName: ["color name", "color_name", "colorname"],
  quantityOwned: ["quantity", "qty", "count", "quantity_owned", "quantityowned"],
  quantityUnit: ["unit", "quantity_unit", "quantityunit"],
  themeTags: ["theme tags", "themes", "theme_tags", "themetags"],
  occasionTags: ["occasion tags", "occasions", "occasion_tags", "occasiontags"],
  primaryImageUrl: [
    "image",
    "image url",
    "image_url",
    "imageurl",
    "photo",
    "picture",
  ],
};

export function autoDetectMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};

  for (const header of headers) {
    const normalized = header.toLowerCase().trim();
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (aliases.includes(normalized)) {
        mapping[header] = field;
        break;
      }
    }
  }

  return mapping;
}

// ── CSV Import ─────────────────────────────────────────────────

export type ImportError = { row: number; message: string };

export type ImportResult = {
  total: number;
  imported: number;
  errors: ImportError[];
};

export async function importItemsFromCsv(
  csvText: string,
  fieldMapping: Record<string, string>,
): Promise<ImportResult> {
  const parsed = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  const rows = parsed.data as Record<string, string>[];
  const errors: ImportError[] = [];
  let imported = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2; // +2 for 1-indexed + header row

    // Map CSV columns to item fields
    const mapped: Record<string, unknown> = {};
    for (const [csvCol, fieldName] of Object.entries(fieldMapping)) {
      const value = row[csvCol]?.trim();
      if (!value) continue;

      if (fieldName === "quantityOwned") {
        mapped[fieldName] = parseFloat(value) || 1;
      } else if (fieldName === "themeTags" || fieldName === "occasionTags" || fieldName === "cardFormatTags") {
        mapped[fieldName] = value.split("|").map((t) => t.trim()).filter(Boolean);
      } else {
        mapped[fieldName] = value;
      }
    }

    // Default item type if not provided
    if (!mapped.itemType) {
      mapped.itemType = "stamp_set";
    }

    // Validate item type
    if (!ITEM_TYPES.includes(mapped.itemType as ItemType)) {
      errors.push({
        row: rowNum,
        message: `Invalid item type "${mapped.itemType}". Valid types: ${ITEM_TYPES.join(", ")}`,
      });
      continue;
    }

    // If the CSV supplied an image URL, fetch it and replace with the local
    // /uploads/... path that Morris will serve. Row-level failures (bad URL,
    // timeout, wrong content type, size over 5MB) are surfaced in errors[]
    // and the item is still created without an image.
    const rawImage = mapped.primaryImageUrl;
    if (typeof rawImage === "string" && rawImage.trim().length > 0) {
      const trimmed = rawImage.trim();
      const result = trimmed.startsWith("data:")
        ? decodeDataUriToUploads(trimmed)
        : await fetchImageToUploads(trimmed);
      if (result.ok) {
        mapped.primaryImageUrl = result.path;
      } else {
        mapped.primaryImageUrl = undefined;
        // A data URI can be megabytes of base64; truncate in error output
        // so errors[] stays readable.
        const display = trimmed.length > 60 ? `${trimmed.slice(0, 60)}…` : trimmed;
        errors.push({
          row: rowNum,
          message: `image import failed (${display}): ${result.error}`,
        });
      }
    }

    // Validate against schema
    const result = createItemSchema.safeParse(mapped);
    if (!result.success) {
      const messages = result.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`);
      errors.push({ row: rowNum, message: messages.join("; ") });
      continue;
    }

    // Check for sentiments column (not in createItemSchema but handled separately)
    const sentimentsCol = Object.entries(fieldMapping).find(
      ([, v]) => v === "sentiments",
    );
    const sentimentTexts: string[] = [];
    if (sentimentsCol) {
      const raw = row[sentimentsCol[0]]?.trim();
      if (raw) {
        sentimentTexts.push(
          ...raw.split("|").map((s) => s.trim()).filter(Boolean),
        );
      }
    }

    // Create the item
    const id = `itm_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const now = new Date().toISOString();
    const data = result.data;

    db.insert(item)
      .values({
        id,
        userId: DEFAULT_USER_ID,
        itemType: data.itemType,
        name: data.name,
        brand: data.brand ?? null,
        productLine: data.productLine ?? null,
        sku: data.sku ?? null,
        barcode: data.barcode ?? null,
        notes: data.notes ?? null,
        primaryImageUrl: data.primaryImageUrl ?? null,
        storageLocationId: data.storageLocationId ?? null,
        quantityMode: data.quantityMode,
        quantityOwned: data.quantityOwned,
        quantityUnit: data.quantityUnit,
        colorFamily: data.colorFamily ?? null,
        colorName: data.colorName ?? null,
        themeTags: JSON.stringify(data.themeTags),
        occasionTags: JSON.stringify(data.occasionTags),
        cardFormatTags: JSON.stringify(data.cardFormatTags),
        createdAt: now,
        updatedAt: now,
      })
      .run();

    // Create sentiments if any
    for (const text of sentimentTexts) {
      const sentId = `sent_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      db.insert(sentimentEntry)
        .values({
          id: sentId,
          itemId: id,
          textOriginal: text,
          textNormalized: normalizeSentiment(text),
          createdAt: now,
        })
        .run();
    }

    imported++;
  }

  return { total: rows.length, imported, errors };
}

// ── CSV Export ──────────────────────────────────────────────────

export function exportItemsCsv(): string {
  const items = db
    .select()
    .from(item)
    .where(
      and(eq(item.userId, DEFAULT_USER_ID), eq(item.isArchived, false)),
    )
    .orderBy(item.name)
    .all();

  const rows = items.map((i) => {
    // Get location name
    let locationName = "";
    if (i.storageLocationId) {
      const loc = db
        .select({ name: storageLocation.name })
        .from(storageLocation)
        .where(eq(storageLocation.id, i.storageLocationId))
        .get();
      locationName = loc?.name ?? "";
    }

    // Get sentiments
    const sents = db
      .select({ text: sentimentEntry.textOriginal })
      .from(sentimentEntry)
      .where(eq(sentimentEntry.itemId, i.id))
      .all();

    return {
      name: i.name,
      itemType: i.itemType,
      brand: i.brand ?? "",
      productLine: i.productLine ?? "",
      sku: i.sku ?? "",
      barcode: i.barcode ?? "",
      quantityOwned: i.quantityOwned,
      quantityUnit: i.quantityUnit,
      colorFamily: i.colorFamily ?? "",
      colorName: i.colorName ?? "",
      location: locationName,
      themeTags: (JSON.parse(i.themeTags || "[]") as string[]).join(" | "),
      occasionTags: (JSON.parse(i.occasionTags || "[]") as string[]).join(" | "),
      sentiments: sents.map((s) => s.text).join(" | "),
      notes: i.notes ?? "",
    };
  });

  return Papa.unparse(rows);
}

// ── JSON Full Export ───────────────────────────────────────────

export function exportFullJson() {
  const items_ = db
    .select()
    .from(item)
    .where(eq(item.userId, DEFAULT_USER_ID))
    .all();

  const sentiments_ = db.select().from(sentimentEntry).all();

  const relationships_ = db.select().from(itemRelationship).all();

  const locations_ = db
    .select()
    .from(storageLocation)
    .where(eq(storageLocation.userId, DEFAULT_USER_ID))
    .all();

  const projects_ = db
    .select()
    .from(project)
    .where(eq(project.userId, DEFAULT_USER_ID))
    .all();

  const projectItems_ = db.select().from(projectItem).all();

  const shoppingList_ = db
    .select()
    .from(shoppingListItem)
    .where(eq(shoppingListItem.userId, DEFAULT_USER_ID))
    .all();

  return {
    exportedAt: new Date().toISOString(),
    items: items_,
    sentiments: sentiments_,
    relationships: relationships_,
    locations: locations_,
    projects: projects_,
    projectItems: projectItems_,
    shoppingList: shoppingList_,
  };
}
