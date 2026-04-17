/**
 * Morris desktop sidecar.
 *
 * Started by the Tauri Rust process (or `pnpm desktop:server` during dev).
 * Sets DATABASE_URL + UPLOADS_DIR to point inside the OS app-data dir,
 * auto-seeds on first launch, then boots Next.js on a random free port and
 * prints `MORRIS_PORT=<port>` to stdout so the parent process can read it.
 */

import path from "path";
import fs from "fs";
import net from "net";
import Database from "better-sqlite3";
import { seed } from "../src/lib/db/seed";

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function dbIsEmpty(dbPath: string): boolean {
  if (!fs.existsSync(dbPath)) return true;
  const db = new Database(dbPath);
  try {
    const row = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='app_user'",
      )
      .get();
    if (!row) return true;
    const user = db.prepare("SELECT id FROM app_user LIMIT 1").get();
    return !user;
  } finally {
    db.close();
  }
}

async function main() {
  const appDataDir =
    process.env.MORRIS_APP_DATA_DIR ??
    path.join(process.env.HOME ?? "/tmp", ".morris");

  fs.mkdirSync(appDataDir, { recursive: true });
  const uploadsDir = path.join(appDataDir, "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });

  const dbPath = path.join(appDataDir, "morris.db");

  // Set env vars BEFORE loading Next (server code reads them)
  process.env.DATABASE_URL = dbPath;
  process.env.UPLOADS_DIR = uploadsDir;
  if (!process.env.NODE_ENV) {
    (process.env as Record<string, string>).NODE_ENV = "production";
  }

  // Auto-seed on first launch
  if (dbIsEmpty(dbPath)) {
    console.error(`[morris] seeding new database at ${dbPath}`);
    seed(dbPath);
  }

  const port = process.env.MORRIS_FIXED_PORT
    ? Number(process.env.MORRIS_FIXED_PORT)
    : await findFreePort();

  // Dynamic import so env vars set above are honored when Next initializes
  const nextMod = await import("next");
  const nextFn = ((nextMod as unknown as { default?: unknown }).default ??
    nextMod) as (opts: unknown) => {
    prepare: () => Promise<void>;
    getRequestHandler: () => (
      req: import("http").IncomingMessage,
      res: import("http").ServerResponse,
    ) => void;
  };
  const projectRoot = path.resolve(
    path.dirname(new URL(import.meta.url).pathname),
    "..",
  );
  const app = nextFn({ dev: false, dir: projectRoot });
  await app.prepare();
  const handle = app.getRequestHandler();

  const http = await import("http");
  const server = http.createServer(
    (req: import("http").IncomingMessage, res: import("http").ServerResponse) =>
      handle(req, res),
  );

  server.listen(port, "127.0.0.1", () => {
    // Parent (Rust) parses this line to discover the port
    console.log(`MORRIS_PORT=${port}`);
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error("[morris] fatal:", err);
  process.exit(1);
});
