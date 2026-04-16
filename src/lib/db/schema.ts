import {
  sqliteTable,
  text,
  real,
  integer,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// ── Enums as const arrays (SQLite has no native enum) ──────────────────────

export const ITEM_TYPES = [
  "stamp_set",
  "coordinating_die",
  "standalone_die",
  "stencil",
  "embossing_folder",
  "ink_pad",
  "cardstock",
  "paper_pad",
  "embellishment",
  "tool_machine",
] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const QUANTITY_MODES = ["discrete", "consumable", "reference"] as const;
export type QuantityMode = (typeof QUANTITY_MODES)[number];

export const RELATIONSHIP_TYPES = [
  "matching_die",
  "matching_stamp",
  "companion_stencil",
  "companion_paper",
  "bundle_member",
  "duplicate_of",
] as const;
export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export const PROJECT_STATUSES = [
  "idea",
  "planned",
  "in_progress",
  "done",
  "archived",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_ITEM_ROLES = [
  "required",
  "optional",
  "tool",
  "used",
] as const;
export type ProjectItemRole = (typeof PROJECT_ITEM_ROLES)[number];

// ── Human-readable labels ──────────────────────────────────────────────────

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  stamp_set: "Stamp Set",
  coordinating_die: "Coordinating Die",
  standalone_die: "Standalone Die",
  stencil: "Stencil",
  embossing_folder: "Embossing Folder",
  ink_pad: "Ink Pad",
  cardstock: "Cardstock",
  paper_pad: "Paper Pad",
  embellishment: "Embellishment",
  tool_machine: "Tool / Machine",
};

export const RELATIONSHIP_TYPE_LABELS: Record<RelationshipType, string> = {
  matching_die: "Matching Die",
  matching_stamp: "Matching Stamp",
  companion_stencil: "Companion Stencil",
  companion_paper: "Companion Paper",
  bundle_member: "Bundle Member",
  duplicate_of: "Duplicate Of",
};

// ── Tables ─────────────────────────────────────────────────────────────────

export const appUser = sqliteTable("app_user", {
  id: text("id").primaryKey(),
  email: text("email").unique(),
  displayName: text("display_name"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const storageLocation = sqliteTable(
  "storage_location",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    parentId: text("parent_id").references((): any => storageLocation.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    note: text("note"),
    labelCode: text("label_code"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [index("idx_location_user").on(table.userId)],
);

export const item = sqliteTable(
  "item",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    itemType: text("item_type").notNull(),
    name: text("name").notNull(),
    brand: text("brand"),
    productLine: text("product_line"),
    sku: text("sku"),
    barcode: text("barcode"),
    description: text("description"),
    notes: text("notes"),
    primaryImageUrl: text("primary_image_url"),
    storageLocationId: text("storage_location_id").references(
      () => storageLocation.id,
      { onDelete: "set null" },
    ),
    quantityMode: text("quantity_mode").notNull().default("discrete"),
    quantityOwned: real("quantity_owned").notNull().default(1),
    quantityUnit: text("quantity_unit").notNull().default("each"),
    colorFamily: text("color_family"),
    colorName: text("color_name"),
    // Arrays stored as JSON text, portable to PostgreSQL text[] or jsonb
    themeTags: text("theme_tags").notNull().default("[]"),
    occasionTags: text("occasion_tags").notNull().default("[]"),
    cardFormatTags: text("card_format_tags").notNull().default("[]"),
    isArchived: integer("is_archived", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index("idx_item_user_type").on(table.userId, table.itemType),
    index("idx_item_user_brand").on(table.userId, table.brand),
    index("idx_item_user_name").on(table.userId, table.name),
    index("idx_item_storage_location").on(table.storageLocationId),
  ],
);

export const sentimentEntry = sqliteTable(
  "sentiment_entry",
  {
    id: text("id").primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => item.id, { onDelete: "cascade" }),
    textOriginal: text("text_original").notNull(),
    textNormalized: text("text_normalized").notNull(),
    category: text("category"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index("idx_sentiment_item").on(table.itemId),
    index("idx_sentiment_normalized").on(table.textNormalized),
  ],
);

export const itemRelationship = sqliteTable(
  "item_relationship",
  {
    id: text("id").primaryKey(),
    sourceItemId: text("source_item_id")
      .notNull()
      .references(() => item.id, { onDelete: "cascade" }),
    targetItemId: text("target_item_id")
      .notNull()
      .references(() => item.id, { onDelete: "cascade" }),
    relationshipType: text("relationship_type").notNull(),
    isBidirectional: integer("is_bidirectional", { mode: "boolean" })
      .notNull()
      .default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    uniqueIndex("idx_item_relationship_unique").on(
      table.sourceItemId,
      table.targetItemId,
      table.relationshipType,
    ),
    index("idx_relationship_source").on(table.sourceItemId),
    index("idx_relationship_target").on(table.targetItemId),
  ],
);

export const project = sqliteTable(
  "project",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status").notNull().default("idea"),
    occasion: text("occasion"),
    cardFormat: text("card_format"),
    dueDate: text("due_date"),
    notes: text("notes"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [index("idx_project_user").on(table.userId)],
);

export const projectItem = sqliteTable(
  "project_item",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => item.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    quantityRequired: real("quantity_required"),
    quantityUnit: text("quantity_unit"),
    quantityReserved: real("quantity_reserved").notNull().default(0),
    note: text("note"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index("idx_project_item_project").on(table.projectId),
    index("idx_project_item_item").on(table.itemId),
  ],
);

export const shoppingListItem = sqliteTable("shopping_list_item", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => appUser.id, { onDelete: "cascade" }),
  projectId: text("project_id").references(() => project.id, {
    onDelete: "set null",
  }),
  itemId: text("item_id").references(() => item.id, { onDelete: "set null" }),
  label: text("label").notNull(),
  desiredQuantity: real("desired_quantity"),
  quantityUnit: text("quantity_unit"),
  reason: text("reason"),
  isPurchased: integer("is_purchased", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const colorPalette = sqliteTable(
  "color_palette",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    colors: text("colors").notNull().default("[]"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [index("idx_palette_user").on(table.userId)],
);

export const projectTemplate = sqliteTable(
  "project_template",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [index("idx_template_user").on(table.userId)],
);

export const projectTemplateItem = sqliteTable(
  "project_template_item",
  {
    id: text("id").primaryKey(),
    templateId: text("template_id")
      .notNull()
      .references(() => projectTemplate.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => item.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    quantityRequired: real("quantity_required"),
    quantityUnit: text("quantity_unit"),
    note: text("note"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index("idx_template_item_template").on(table.templateId),
    index("idx_template_item_item").on(table.itemId),
  ],
);

// ── Type exports for row inference ─────────────────────────────────────────

export type AppUser = typeof appUser.$inferSelect;
export type StorageLocation = typeof storageLocation.$inferSelect;
export type Item = typeof item.$inferSelect;
export type SentimentEntry = typeof sentimentEntry.$inferSelect;
export type ItemRelationship = typeof itemRelationship.$inferSelect;
export type Project = typeof project.$inferSelect;
export type ProjectItem = typeof projectItem.$inferSelect;
export type ShoppingListItem = typeof shoppingListItem.$inferSelect;
export type ColorPalette = typeof colorPalette.$inferSelect;
export type ProjectTemplate = typeof projectTemplate.$inferSelect;
export type ProjectTemplateItem = typeof projectTemplateItem.$inferSelect;
