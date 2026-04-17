import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "path";
import fs from "fs";

export function seed(dbPathOverride?: string) {
  const dbPath =
    dbPathOverride ?? process.env.DATABASE_URL ?? "./data/morris.db";
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });

  console.log("Seeding database...");

  // Create tables
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS app_user (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      display_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS storage_location (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      parent_id TEXT REFERENCES storage_location(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      note TEXT,
      label_code TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS item (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      item_type TEXT NOT NULL,
      name TEXT NOT NULL,
      brand TEXT,
      product_line TEXT,
      sku TEXT,
      barcode TEXT,
      description TEXT,
      notes TEXT,
      primary_image_url TEXT,
      storage_location_id TEXT REFERENCES storage_location(id) ON DELETE SET NULL,
      quantity_mode TEXT NOT NULL DEFAULT 'discrete',
      quantity_owned REAL NOT NULL DEFAULT 1,
      quantity_unit TEXT NOT NULL DEFAULT 'each',
      color_family TEXT,
      color_name TEXT,
      theme_tags TEXT NOT NULL DEFAULT '[]',
      occasion_tags TEXT NOT NULL DEFAULT '[]',
      card_format_tags TEXT NOT NULL DEFAULT '[]',
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sentiment_entry (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      text_original TEXT NOT NULL,
      text_normalized TEXT NOT NULL,
      category TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS item_relationship (
      id TEXT PRIMARY KEY,
      source_item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      target_item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL,
      is_bidirectional INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (source_item_id <> target_item_id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_item_relationship_unique
      ON item_relationship(source_item_id, target_item_id, relationship_type);

    CREATE TABLE IF NOT EXISTS project (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'idea',
      occasion TEXT,
      card_format TEXT,
      due_date TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_item (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES project(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      quantity_required REAL,
      quantity_unit TEXT,
      quantity_reserved REAL NOT NULL DEFAULT 0,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shopping_list_item (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      project_id TEXT REFERENCES project(id) ON DELETE SET NULL,
      item_id TEXT REFERENCES item(id) ON DELETE SET NULL,
      label TEXT NOT NULL,
      desired_quantity REAL,
      quantity_unit TEXT,
      reason TEXT,
      is_purchased INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_location_user ON storage_location(user_id);
    CREATE INDEX IF NOT EXISTS idx_item_user_type ON item(user_id, item_type);
    CREATE INDEX IF NOT EXISTS idx_item_user_brand ON item(user_id, brand);
    CREATE INDEX IF NOT EXISTS idx_item_user_name ON item(user_id, name);
    CREATE INDEX IF NOT EXISTS idx_item_storage_location ON item(storage_location_id);
    CREATE INDEX IF NOT EXISTS idx_sentiment_item ON sentiment_entry(item_id);
    CREATE INDEX IF NOT EXISTS idx_sentiment_normalized ON sentiment_entry(text_normalized);
    CREATE INDEX IF NOT EXISTS idx_relationship_source ON item_relationship(source_item_id);
    CREATE INDEX IF NOT EXISTS idx_relationship_target ON item_relationship(target_item_id);
    CREATE INDEX IF NOT EXISTS idx_project_user ON project(user_id);
    CREATE INDEX IF NOT EXISTS idx_project_item_project ON project_item(project_id);
    CREATE INDEX IF NOT EXISTS idx_project_item_item ON project_item(item_id);

    CREATE TABLE IF NOT EXISTS project_template (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_template_user ON project_template(user_id);

    CREATE TABLE IF NOT EXISTS project_template_item (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL REFERENCES project_template(id) ON DELETE CASCADE,
      item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      quantity_required REAL,
      quantity_unit TEXT,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_template_item_template ON project_template_item(template_id);
    CREATE INDEX IF NOT EXISTS idx_template_item_item ON project_template_item(item_id);

    CREATE TABLE IF NOT EXISTS color_palette (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT,
      colors TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_palette_user ON color_palette(user_id);
  `);

  // Default user
  db.insert(schema.appUser)
    .values({
      id: "user_default",
      email: "crafter@example.com",
      displayName: "Crafter",
    })
    .onConflictDoNothing()
    .run();

  // Sample locations
  const locations = [
    { id: "loc_craft_room", name: "Craft Room" },
    { id: "loc_binder_1", name: "Stamp Binder 1", parentId: "loc_craft_room" },
    { id: "loc_binder_2", name: "Stamp Binder 2", parentId: "loc_craft_room" },
    {
      id: "loc_die_drawer",
      name: "Die Storage Drawer",
      parentId: "loc_craft_room",
    },
    { id: "loc_ink_shelf", name: "Ink Shelf", parentId: "loc_craft_room" },
    { id: "loc_paper_cart", name: "Paper Cart", parentId: "loc_craft_room" },
  ];

  for (const loc of locations) {
    db.insert(schema.storageLocation)
      .values({ ...loc, userId: "user_default" })
      .onConflictDoNothing()
      .run();
  }

  // Sample items
  const items = [
    {
      id: "itm_birthday_blooms",
      itemType: "stamp_set",
      name: "Birthday Blooms",
      brand: "Stampin' Up!",
      productLine: "Annual Catalog 2024",
      sku: "SU-159678",
      barcode: "4007885159678",
      storageLocationId: "loc_binder_1",
      themeTags: JSON.stringify(["floral", "birthday"]),
      occasionTags: JSON.stringify(["birthday", "celebration"]),
    },
    {
      id: "itm_blooms_die",
      itemType: "coordinating_die",
      name: "Blooms Dies",
      brand: "Stampin' Up!",
      productLine: "Annual Catalog 2024",
      storageLocationId: "loc_die_drawer",
      themeTags: JSON.stringify(["floral"]),
    },
    {
      id: "itm_lovely_lattice",
      itemType: "stamp_set",
      name: "Lovely Lattice",
      brand: "Stampin' Up!",
      storageLocationId: "loc_binder_1",
      themeTags: JSON.stringify(["floral", "elegant"]),
      occasionTags: JSON.stringify(["sympathy", "thinking_of_you"]),
    },
    {
      id: "itm_memento_black",
      itemType: "ink_pad",
      name: "Memento Tuxedo Black",
      brand: "Tsukineko",
      sku: "ME-900",
      barcode: "712353310001",
      storageLocationId: "loc_ink_shelf",
      colorFamily: "black",
      colorName: "Tuxedo Black",
    },
    {
      id: "itm_whisper_white",
      itemType: "cardstock",
      name: "Whisper White Cardstock",
      brand: "Stampin' Up!",
      storageLocationId: "loc_paper_cart",
      colorFamily: "white",
      colorName: "Whisper White",
      quantityMode: "consumable",
      quantityOwned: 40,
      quantityUnit: "sheets",
    },
    {
      id: "itm_rose_stencil",
      itemType: "stencil",
      name: "Rose Garden Stencil",
      brand: "Hero Arts",
      storageLocationId: "loc_die_drawer",
      themeTags: JSON.stringify(["floral", "garden"]),
    },
    {
      id: "itm_linen_folder",
      itemType: "embossing_folder",
      name: "Linen Texture Folder",
      brand: "Sizzix",
      storageLocationId: "loc_die_drawer",
      themeTags: JSON.stringify(["texture", "classic"]),
    },
    {
      id: "itm_rhinestones",
      itemType: "embellishment",
      name: "Self-Adhesive Rhinestones",
      brand: "Hero Arts",
      storageLocationId: "loc_craft_room",
      quantityMode: "consumable",
      quantityOwned: 30,
      quantityUnit: "pieces",
      themeTags: JSON.stringify(["sparkle", "bling"]),
      occasionTags: JSON.stringify(["wedding", "celebration"]),
    },
    {
      id: "itm_trimmer",
      itemType: "tool_machine",
      name: "Paper Trimmer 12 inch",
      brand: "Fiskars",
      storageLocationId: "loc_craft_room",
      primaryImageUrl: "/assets/morris.png",
    },
  ];

  for (const it of items) {
    db.insert(schema.item)
      .values({ ...it, userId: "user_default" })
      .onConflictDoNothing()
      .run();
  }

  // Sample sentiments
  const sentiments = [
    {
      id: "sent_1",
      itemId: "itm_birthday_blooms",
      textOriginal: "Happy Birthday!",
      textNormalized: "happy birthday",
      category: "birthday",
    },
    {
      id: "sent_2",
      itemId: "itm_birthday_blooms",
      textOriginal: "Wishing you a wonderful day",
      textNormalized: "wishing you a wonderful day",
      category: "birthday",
    },
    {
      id: "sent_3",
      itemId: "itm_birthday_blooms",
      textOriginal: "Make a wish!",
      textNormalized: "make a wish",
      category: "birthday",
    },
    {
      id: "sent_4",
      itemId: "itm_lovely_lattice",
      textOriginal: "Thinking of you",
      textNormalized: "thinking of you",
      category: "thinking_of_you",
    },
    {
      id: "sent_5",
      itemId: "itm_lovely_lattice",
      textOriginal: "With heartfelt sympathy",
      textNormalized: "with heartfelt sympathy",
      category: "sympathy",
    },
    {
      id: "sent_6",
      itemId: "itm_lovely_lattice",
      textOriginal: "You are in my thoughts",
      textNormalized: "you are in my thoughts",
      category: "thinking_of_you",
    },
  ];

  for (const s of sentiments) {
    db.insert(schema.sentimentEntry)
      .values(s)
      .onConflictDoNothing()
      .run();
  }

  // Sample relationships
  db.insert(schema.itemRelationship)
    .values({
      id: "rel_1",
      sourceItemId: "itm_birthday_blooms",
      targetItemId: "itm_blooms_die",
      relationshipType: "matching_die",
      isBidirectional: true,
    })
    .onConflictDoNothing()
    .run();

  // Sample project
  db.insert(schema.project)
    .values({
      id: "prj_birthday_mom",
      userId: "user_default",
      title: "Birthday Card for Mom",
      status: "in_progress",
      occasion: "Birthday",
      cardFormat: "A2",
      notes: "Use floral theme, she loves pink and purple",
    })
    .onConflictDoNothing()
    .run();

  // Project items — some with quantity required > available to demo missing
  const projectItems = [
    {
      id: "pi_1",
      projectId: "prj_birthday_mom",
      itemId: "itm_birthday_blooms",
      role: "required",
      quantityRequired: 1,
      quantityUnit: "each",
      quantityReserved: 1,
    },
    {
      id: "pi_2",
      projectId: "prj_birthday_mom",
      itemId: "itm_blooms_die",
      role: "required",
      quantityRequired: 1,
      quantityUnit: "each",
      quantityReserved: 1,
    },
    {
      id: "pi_3",
      projectId: "prj_birthday_mom",
      itemId: "itm_whisper_white",
      role: "required",
      quantityRequired: 4,
      quantityUnit: "sheets",
      quantityReserved: 4,
    },
    {
      id: "pi_4",
      projectId: "prj_birthday_mom",
      itemId: "itm_memento_black",
      role: "tool",
      quantityRequired: 1,
      quantityUnit: "each",
      quantityReserved: 0,
    },
  ];

  for (const pi of projectItems) {
    db.insert(schema.projectItem)
      .values(pi)
      .onConflictDoNothing()
      .run();
  }

  console.log("Seed complete.");
  sqlite.close();
}

// Run seed only when invoked directly (e.g. `tsx src/lib/db/seed.ts`)
if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  import.meta.url === `file://${path.resolve(process.argv[1])}`
) {
  seed();
}
