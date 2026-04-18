import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

export type BackupOptions = {
  dbPath: string;
  backupDir: string;
  sqlite: Database.Database;
  /** How often to check. Default 1h. */
  checkIntervalMs?: number;
  /** Minimum age of the newest backup before creating a new one. Default 24h. */
  minAgeMs?: number;
  /** Number of backups to retain. Default 14. */
  retentionCount?: number;
};

const ONE_HOUR = 60 * 60 * 1000;
const ONE_DAY = 24 * ONE_HOUR;
const DEFAULT_RETENTION = 14;

/**
 * Run a backup iff the newest existing backup is older than minAgeMs.
 * Returns the path of the new backup (or null if skipped).
 */
export async function maybeRunBackup(
  opts: BackupOptions,
): Promise<string | null> {
  const minAge = opts.minAgeMs ?? ONE_DAY;
  const retentionCount = opts.retentionCount ?? DEFAULT_RETENTION;

  fs.mkdirSync(opts.backupDir, { recursive: true });
  const existing = fs
    .readdirSync(opts.backupDir)
    .filter((f) => f.startsWith("morris-") && f.endsWith(".db"))
    .map((f) => ({
      name: f,
      path: path.join(opts.backupDir, f),
      mtime: fs.statSync(path.join(opts.backupDir, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime); // newest first

  const newest = existing[0];
  if (newest && Date.now() - newest.mtime < minAge) {
    return null; // not yet due
  }

  const ts = new Date().toISOString().replace(/[:.]/g, "").replace("T", "-");
  const outPath = path.join(opts.backupDir, `morris-${ts}.db`);

  // better-sqlite3's Database#backup() is the safe SQLite online-backup
  // API. It handles WAL correctly without pausing the main DB and is
  // atomic from the reader's perspective.
  await opts.sqlite.backup(outPath);

  // Retention: keep the N newest, prune the rest.
  const all = [
    { path: outPath, mtime: Date.now() },
    ...existing,
  ].sort((a, b) => b.mtime - a.mtime);
  for (const entry of all.slice(retentionCount)) {
    fs.rmSync(entry.path, { force: true });
  }

  return outPath;
}

/**
 * Schedule a daily-at-most backup check. Runs immediately, then every
 * checkIntervalMs. Returns a disposer (clearInterval handle) — mostly
 * useful for tests.
 */
export function startDailyBackups(opts: BackupOptions): () => void {
  const run = () => {
    void maybeRunBackup(opts).catch((err) => {
      console.warn("[backup] failed:", err);
    });
  };
  run(); // kick off immediately on server start
  const handle = setInterval(run, opts.checkIntervalMs ?? ONE_HOUR);
  // Don't let the interval keep the process alive on its own.
  handle.unref?.();
  return () => clearInterval(handle);
}
