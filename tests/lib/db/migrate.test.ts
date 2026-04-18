import { describe, it, expect } from "vitest";
import Database from "better-sqlite3";
import fs from "fs";
import os from "os";
import path from "path";
import { ensureBaselineStamp, runMigrations } from "@/lib/db/migrate";

const migrationsFolder = path.resolve(__dirname, "../../../drizzle");

function tmpdb(): string {
  return path.join(
    os.tmpdir(),
    `morris-migrate-${Date.now()}-${Math.random().toString(36).slice(2)}.db`,
  );
}

describe("runMigrations", () => {
  it("creates all tables on a fresh DB", () => {
    const p = tmpdb();
    try {
      const sqlite = new Database(p);
      sqlite.pragma("foreign_keys = ON");
      runMigrations(sqlite, migrationsFolder);
      const tables = (
        sqlite
          .prepare("SELECT name FROM sqlite_master WHERE type='table'")
          .all() as Array<{ name: string }>
      ).map((r) => r.name);
      expect(tables).toContain("app_user");
      expect(tables).toContain("item");
      expect(tables).toContain("__drizzle_migrations");
      sqlite.close();
    } finally {
      fs.rmSync(p, { force: true });
    }
  });

  it("stamps a pre-migration DB without recreating existing tables", () => {
    const p = tmpdb();
    try {
      const sqlite = new Database(p);
      // Simulate a pre-migration DB: seed created app_user directly.
      sqlite.exec(
        "CREATE TABLE app_user (id TEXT PRIMARY KEY, email TEXT); INSERT INTO app_user VALUES ('u1','a@b');",
      );
      runMigrations(sqlite, migrationsFolder);
      // __drizzle_migrations must exist now.
      const tables = (
        sqlite
          .prepare("SELECT name FROM sqlite_master WHERE type='table'")
          .all() as Array<{ name: string }>
      ).map((r) => r.name);
      expect(tables).toContain("__drizzle_migrations");
      // Stamp row is present.
      const n = sqlite
        .prepare("SELECT COUNT(*) as c FROM __drizzle_migrations")
        .get() as { c: number };
      expect(n.c).toBe(1);
      // Original row survived.
      const u = sqlite
        .prepare("SELECT email FROM app_user WHERE id=?")
        .get("u1") as { email: string };
      expect(u.email).toBe("a@b");
      sqlite.close();
    } finally {
      fs.rmSync(p, { force: true });
    }
  });

  it("is idempotent across runs", () => {
    const p = tmpdb();
    try {
      const sqlite = new Database(p);
      runMigrations(sqlite, migrationsFolder);
      runMigrations(sqlite, migrationsFolder); // second call must be no-op
      const n = sqlite
        .prepare("SELECT COUNT(*) as c FROM __drizzle_migrations")
        .get() as { c: number };
      expect(n.c).toBe(1);
      sqlite.close();
    } finally {
      fs.rmSync(p, { force: true });
    }
  });
});
