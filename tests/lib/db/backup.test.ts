import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Database from "better-sqlite3";
import fs from "fs";
import os from "os";
import path from "path";
import { maybeRunBackup } from "@/lib/db/backup";

describe("maybeRunBackup", () => {
  let tmpRoot: string;
  let dbPath: string;
  let backupDir: string;
  let sqlite: Database.Database;

  beforeEach(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "morris-bk-"));
    dbPath = path.join(tmpRoot, "morris.db");
    backupDir = path.join(tmpRoot, "backups");
    sqlite = new Database(dbPath);
    sqlite.exec("CREATE TABLE t (x INTEGER); INSERT INTO t VALUES (1);");
  });

  afterEach(() => {
    sqlite.close();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  it("creates a backup when none exists", async () => {
    const result = await maybeRunBackup({ dbPath, backupDir, sqlite });
    expect(result).not.toBeNull();
    expect(fs.existsSync(result!)).toBe(true);
    // Opening the backup with sqlite should show the same table contents.
    const copy = new Database(result!);
    const rows = copy.prepare("SELECT x FROM t").all();
    expect(rows).toEqual([{ x: 1 }]);
    copy.close();
  });

  it("skips when the newest backup is younger than minAge", async () => {
    await maybeRunBackup({ dbPath, backupDir, sqlite });
    const again = await maybeRunBackup({ dbPath, backupDir, sqlite });
    expect(again).toBeNull();
  });

  it("prunes to retentionCount", async () => {
    // Force minAge=0 so each call makes a new backup.
    for (let i = 0; i < 5; i++) {
      await maybeRunBackup({
        dbPath,
        backupDir,
        sqlite,
        minAgeMs: 0,
        retentionCount: 3,
      });
      // Tiny delay so mtimes differ (same-ms mtimes confuse the sort).
      await new Promise((r) => setTimeout(r, 15));
    }
    const files = fs
      .readdirSync(backupDir)
      .filter((f) => f.endsWith(".db"));
    expect(files.length).toBe(3);
  });
});
