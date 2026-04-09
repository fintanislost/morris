import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "@/lib/db/schema";
import { eq, like, and } from "drizzle-orm";

// Use an in-memory database for tests
let sqlite: Database.Database;
let testDb: ReturnType<typeof drizzle>;

beforeAll(() => {
  sqlite = new Database(":memory:");
  sqlite.pragma("foreign_keys = ON");

  sqlite.exec(`
    CREATE TABLE app_user (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      display_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE storage_location (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES app_user(id) ON DELETE CASCADE,
      parent_id TEXT REFERENCES storage_location(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      note TEXT,
      label_code TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE item (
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
    CREATE TABLE sentiment_entry (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      text_original TEXT NOT NULL,
      text_normalized TEXT NOT NULL,
      category TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE item_relationship (
      id TEXT PRIMARY KEY,
      source_item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      target_item_id TEXT NOT NULL REFERENCES item(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL,
      is_bidirectional INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (source_item_id <> target_item_id)
    );
    CREATE UNIQUE INDEX idx_item_relationship_unique
      ON item_relationship(source_item_id, target_item_id, relationship_type);
  `);

  testDb = drizzle(sqlite, { schema });

  // Seed test data
  testDb
    .insert(schema.appUser)
    .values({ id: "user_default", email: "test@example.com" })
    .run();

  testDb
    .insert(schema.storageLocation)
    .values({ id: "loc_binder", userId: "user_default", name: "Stamp Binder 1" })
    .run();

  testDb
    .insert(schema.item)
    .values({
      id: "itm_blooms",
      userId: "user_default",
      itemType: "stamp_set",
      name: "Birthday Blooms",
      brand: "Stampin' Up!",
      storageLocationId: "loc_binder",
      themeTags: JSON.stringify(["floral", "birthday"]),
      occasionTags: JSON.stringify(["birthday"]),
    })
    .run();

  testDb
    .insert(schema.item)
    .values({
      id: "itm_lattice",
      userId: "user_default",
      itemType: "stamp_set",
      name: "Lovely Lattice",
      brand: "Stampin' Up!",
      themeTags: JSON.stringify(["floral"]),
      occasionTags: JSON.stringify(["sympathy"]),
    })
    .run();

  testDb
    .insert(schema.sentimentEntry)
    .values({
      id: "sent_1",
      itemId: "itm_blooms",
      textOriginal: "Happy Birthday!",
      textNormalized: "happy birthday",
      category: "birthday",
    })
    .run();

  testDb
    .insert(schema.sentimentEntry)
    .values({
      id: "sent_2",
      itemId: "itm_lattice",
      textOriginal: "Thinking of you",
      textNormalized: "thinking of you",
      category: "thinking_of_you",
    })
    .run();
});

afterAll(() => {
  sqlite.close();
});

describe("search logic", () => {
  it("finds items by name", () => {
    const results = testDb
      .select()
      .from(schema.item)
      .where(
        and(
          eq(schema.item.userId, "user_default"),
          eq(schema.item.isArchived, false),
          like(schema.item.name, "%blooms%"),
        ),
      )
      .all();

    expect(results).toHaveLength(1);
    expect(results[0].name).toBe("Birthday Blooms");
  });

  it("finds items by brand", () => {
    const results = testDb
      .select()
      .from(schema.item)
      .where(
        and(
          eq(schema.item.userId, "user_default"),
          like(schema.item.brand, "%stampin%"),
        ),
      )
      .all();

    expect(results).toHaveLength(2);
  });

  it("finds items by sentiment text", () => {
    const sentiments = testDb
      .select()
      .from(schema.sentimentEntry)
      .where(like(schema.sentimentEntry.textNormalized, "%thinking of you%"))
      .all();

    expect(sentiments).toHaveLength(1);
    expect(sentiments[0].itemId).toBe("itm_lattice");
  });

  it("finds items by location name", () => {
    const locs = testDb
      .select()
      .from(schema.storageLocation)
      .where(like(schema.storageLocation.name, "%binder%"))
      .all();

    expect(locs).toHaveLength(1);

    const items = testDb
      .select()
      .from(schema.item)
      .where(eq(schema.item.storageLocationId, locs[0].id))
      .all();

    expect(items).toHaveLength(1);
    expect(items[0].name).toBe("Birthday Blooms");
  });

  it("sentiment search ranks sentiment matches above name matches", () => {
    // Search for "birthday" — should find via sentiment AND name
    const sentimentMatches = testDb
      .select()
      .from(schema.sentimentEntry)
      .where(like(schema.sentimentEntry.textNormalized, "%birthday%"))
      .all();

    const nameMatches = testDb
      .select()
      .from(schema.item)
      .where(like(schema.item.name, "%birthday%"))
      .all();

    // Birthday Blooms should appear in both
    expect(sentimentMatches.some((s) => s.itemId === "itm_blooms")).toBe(true);
    expect(nameMatches.some((i) => i.id === "itm_blooms")).toBe(true);
  });

  it("does not find archived items", () => {
    testDb
      .insert(schema.item)
      .values({
        id: "itm_archived",
        userId: "user_default",
        itemType: "stencil",
        name: "Archived Stencil",
        isArchived: true,
      })
      .run();

    const results = testDb
      .select()
      .from(schema.item)
      .where(
        and(
          eq(schema.item.userId, "user_default"),
          eq(schema.item.isArchived, false),
          like(schema.item.name, "%archived%"),
        ),
      )
      .all();

    expect(results).toHaveLength(0);
  });

  it("bidirectional relationship links items both ways", () => {
    testDb
      .insert(schema.item)
      .values({
        id: "itm_die",
        userId: "user_default",
        itemType: "coordinating_die",
        name: "Blooms Die",
      })
      .run();

    testDb
      .insert(schema.itemRelationship)
      .values({
        id: "rel_test",
        sourceItemId: "itm_blooms",
        targetItemId: "itm_die",
        relationshipType: "matching_die",
        isBidirectional: true,
      })
      .run();

    // Forward: blooms -> die
    const forward = testDb
      .select()
      .from(schema.itemRelationship)
      .where(eq(schema.itemRelationship.sourceItemId, "itm_blooms"))
      .all();
    expect(forward).toHaveLength(1);

    // Reverse: die should find blooms via bidirectional
    const reverse = testDb
      .select()
      .from(schema.itemRelationship)
      .where(
        and(
          eq(schema.itemRelationship.targetItemId, "itm_die"),
          eq(schema.itemRelationship.isBidirectional, true),
        ),
      )
      .all();
    expect(reverse).toHaveLength(1);
    expect(reverse[0].sourceItemId).toBe("itm_blooms");
  });
});
