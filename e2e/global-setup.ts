import { execSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default function globalSetup() {
  const root = path.resolve(__dirname, "..");
  const dbPath = path.join(root, "data", "morris-e2e.db");

  // Remove existing test database for a clean slate
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    const file = dbPath + suffix;
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  }

  // Seed a fresh test database
  execSync("tsx src/lib/db/seed.ts", {
    cwd: root,
    env: { ...process.env, DATABASE_URL: dbPath },
    stdio: "inherit",
  });
}
