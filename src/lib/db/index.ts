import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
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
 * Auto-seed on first launch for the desktop/Tauri build.
 *
 * Triggered only when MORRIS_AUTO_SEED=1 AND the `app_user` table does not
 * yet exist. Safe no-op for the web build (env var unset).
 */
if (process.env.MORRIS_AUTO_SEED === "1") {
  const tableCheck = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='app_user'",
    )
    .get();
  if (!tableCheck) {
    // Lazy require so we don't pull seed logic into the normal web runtime.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { seed } = require("./seed");
    seed(dbPath);
  }
}

export const db = drizzle(sqlite, { schema });
export { schema };
