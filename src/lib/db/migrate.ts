import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createHash } from "node:crypto";
import path from "path";
import fs from "fs";

/**
 * Drizzle tracks applied migrations in `__drizzle_migrations`. For DBs
 * created before we wired migrations (i.e., seed.ts built the schema
 * directly), the user tables exist but the migration tracking table
 * doesn't. Running migrations against such a DB would try to
 * `CREATE TABLE app_user` again and fail.
 *
 * Fix: detect that situation and insert a pre-populated
 * `__drizzle_migrations` row for the baseline 0000 migration so drizzle's
 * migrate() treats it as already applied. Anything newer than 0000 then
 * runs normally.
 */
export function ensureBaselineStamp(
  sqlite: Database.Database,
  migrationsFolder: string,
): void {
  // If __drizzle_migrations already exists, drizzle is in control.
  const tracker = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='__drizzle_migrations'",
    )
    .get();
  if (tracker) return;

  // Fresh DB? migrate() will build everything from scratch — nothing to stamp.
  const appUser = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='app_user'",
    )
    .get();
  if (!appUser) return;

  // Existing populated DB without tracking — stamp the baseline as applied.
  const journalPath = path.join(migrationsFolder, "meta", "_journal.json");
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
    entries: Array<{ idx: number; when: number; tag: string }>;
  };
  const first = journal.entries[0];
  if (!first) throw new Error("baseline migration journal is empty");

  const sqlPath = path.join(migrationsFolder, `${first.tag}.sql`);
  const sql = fs.readFileSync(sqlPath, "utf8");

  // Hash the way drizzle-kit does when it reads migration files. The exact
  // algorithm is SHA256 of the raw file contents (see
  // drizzle-orm/src/sqlite-core/dialect.ts readMigrationFiles()).
  const hash = createHash("sha256").update(sql).digest("hex");

  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS __drizzle_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hash TEXT NOT NULL,
      created_at NUMERIC
    );
  `);
  sqlite
    .prepare(
      "INSERT INTO __drizzle_migrations (hash, created_at) VALUES (?, ?)",
    )
    .run(hash, first.when);
}

export function runMigrations(
  sqlite: Database.Database,
  migrationsFolder: string,
): void {
  ensureBaselineStamp(sqlite, migrationsFolder);
  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder });
}

/**
 * Make sure a single-user Morris install has its `user_default` row. All
 * inserts in `src/server/*` set `user_id = "user_default"` against a
 * FOREIGN KEY to `app_user`; without this row a fresh install can't add
 * anything (first `POST /api/items` returns 500 — "FOREIGN KEY constraint
 * failed"). The full `seed.ts` flow also creates this row, but seed only
 * runs when `MORRIS_AUTO_SEED=1`, which is desktop-only. Web / docker /
 * `pnpm dev` installs need the bootstrap unconditionally.
 *
 * Idempotent via `INSERT OR IGNORE`. Safe to call on every startup.
 */
export function ensureDefaultUser(sqlite: Database.Database): void {
  sqlite
    .prepare(
      "INSERT OR IGNORE INTO app_user (id, email, display_name) VALUES (?, ?, ?)",
    )
    .run("user_default", "user@local", "Default User");
}
