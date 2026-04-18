import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { runMigrations, ensureDefaultUser } from "./migrate";
import { startDailyBackups } from "./backup";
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

// Bootstrap the `user_default` row every startup so fresh web / docker /
// `pnpm dev` installs can insert items without hitting a FK constraint.
// Placed AFTER the seed gate: on desktop where MORRIS_AUTO_SEED=1, seed
// already creates user_default and this no-ops; on web where seed is
// skipped, this ensures the minimal row needed for any insert to succeed.
ensureDefaultUser(sqlite);

/**
 * Daily-at-most backup of morris.db into <app-data-dir>/backups/.
 * Scheduler only runs while the server is up — weekly users get weekly
 * backups, not daily. Documented caveat in docs/DESKTOP.md.
 */
const backupDir =
  process.env.MORRIS_BACKUP_DIR
  ?? path.join(path.dirname(dbPath), "backups");
if (
  process.env.NODE_ENV !== "test"
  && process.env.MORRIS_DISABLE_BACKUPS !== "1"
) {
  startDailyBackups({ dbPath, backupDir, sqlite });
}

export const db = drizzle(sqlite, { schema });
export { schema };
