#!/usr/bin/env node
/**
 * Build the Next.js app for desktop consumption.
 *
 * Next's `output: "standalone"` mode produces `.next/standalone/server.js`
 * with a minimal node_modules, but it deliberately does NOT copy:
 *   - `.next/static`    (client JS/CSS chunks)
 *   - `public/*`        (public assets)
 *
 * The project is expected to copy those itself. This script does the
 * `next build` and the two copies in one step so the Tauri sidecar has
 * a self-contained tree to ship.
 *
 * See: https://nextjs.org/docs/app/api-reference/config/next-config-js/output#automatically-copying-traced-files
 */

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

function run(cmd, args) {
  const result = spawnSync(cmd, args, {
    cwd: projectRoot,
    stdio: "inherit",
    env: process.env,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const skipBuild = process.argv.includes("--no-build");

if (!skipBuild) {
  run("pnpm", ["build"]);
}

const standaloneDir = path.join(projectRoot, ".next", "standalone");
if (!existsSync(standaloneDir)) {
  console.error(
    "[build-desktop] .next/standalone/ missing — did `next build` fail or is `output: \"standalone\"` not set?",
  );
  process.exit(1);
}

const staticSrc = path.join(projectRoot, ".next", "static");
const staticDst = path.join(standaloneDir, ".next", "static");
if (existsSync(staticDst)) rmSync(staticDst, { recursive: true, force: true });
cpSync(staticSrc, staticDst, { recursive: true });
console.log("[build-desktop] copied .next/static → .next/standalone/.next/static");

const publicSrc = path.join(projectRoot, "public");
const publicDst = path.join(standaloneDir, "public");
if (existsSync(publicDst)) rmSync(publicDst, { recursive: true, force: true });
cpSync(publicSrc, publicDst, { recursive: true });
console.log("[build-desktop] copied public/ → .next/standalone/public");

console.log("[build-desktop] done");
