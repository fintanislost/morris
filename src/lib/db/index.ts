import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { runMigrations } from "./migrate";
import path from "path";
import fs from "fs";

const dbPath = process.env.DATABASE_URL ?? "./data/morris.db";

// Ensure directory exists
const dir = path.dirname(dbPath);
if (!fs.existsSync(dir)) {
  fs.mkdirSync(dir, { recursive: true });
}

const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

/**
 * Run drizzle migrations so an existing install with an older schema
 * upgrades cleanly. The migration runner also stamps pre-migration DBs
 * (created before migrations were wired) as "0000 already applied" so
 * the CREATE TABLE statements don't collide.
 */
const migrationsFolder =
  process.env.MORRIS_MIGRATIONS_DIR ?? path.join(process.cwd(), "drizzle");
if (fs.existsSync(migrationsFolder)) {
  runMigrations(sqlite, migrationsFolder);
} else {
  console.warn(
    `[db] migrations folder not found at ${migrationsFolder}; skipping`,
  );
}

/**
 * Auto-seed on first launch for the desktop/Tauri build.
 *
 * Triggered only when MORRIS_AUTO_SEED=1 AND `app_user` is empty. Before
 * migrations were wired we checked table *existence* here — but drizzle's
 * migrate() now always creates the schema before this runs, so we check
 * row count instead. Safe no-op for the web build (env var unset).
 */
if (process.env.MORRIS_AUTO_SEED === "1") {
  const userRow = sqlite
    .prepare("SELECT COUNT(*) as n FROM app_user")
    .get() as { n: number };
  if (userRow.n === 0) {
    // Lazy require so we don't pull seed logic into the normal web runtime.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { seed } = require("./seed");
    seed(dbPath);
  }
}

export const db = drizzle(sqlite, { schema });
export { schema };
