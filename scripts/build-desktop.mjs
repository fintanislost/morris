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
const skipSidecarInstall =
  process.argv.includes("--skip-sidecar-install") ||
  process.env.MORRIS_SKIP_SIDECAR_INSTALL === "1";

// Fetch the Node sidecar binary for the host platform before Tauri bundles.
// Idempotent — the script short-circuits when the binary is already present
// at the pinned version. A CI job targeting a different triple must invoke
// scripts/fetch-node-sidecar.mjs itself before `pnpm tauri:build`, passing
// --target explicitly.
const fetchResult = spawnSync(
  "node",
  [path.join(__dirname, "fetch-node-sidecar.mjs")],
  { stdio: "inherit", cwd: projectRoot, env: process.env },
);
if (fetchResult.status !== 0) {
  console.error("[build-desktop] fetch-node-sidecar.mjs failed");
  process.exit(fetchResult.status ?? 1);
}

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

// Build the self-contained deployment into src-tauri/bundled-server/ so
// Tauri's `bundle.resources` glob can ship it inside the app bundle.
//
// Why not just `cp -a .next/standalone`? Because Tauri's bundler follows
// symlinks when packaging resources — it copies the resolved directory of
// `node_modules/next` but drops the `.pnpm/next@.../node_modules/styled-jsx`
// sibling that Node needs for resolution, yielding
//     Error: Cannot find module 'styled-jsx/package.json'
// at first request. pnpm's symlinked layout only works in-place.
//
// Fix: run a fresh `npm install --omit=dev` against the standalone's own
// package.json, producing a flat hoisted `node_modules/` with no symlinks.
// Tauri can then ship it unchanged.
const bundledDst = path.join(projectRoot, "src-tauri", "bundled-server");

if (skipSidecarInstall && existsSync(path.join(bundledDst, "node_modules"))) {
  // Refresh server.js, package.json, .next/, public/ but leave node_modules.
  for (const entry of ["server.js", "package.json", ".next", "public"]) {
    const src = path.join(standaloneDir, entry);
    const dst = path.join(bundledDst, entry);
    if (!existsSync(src)) continue;
    if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
    cpSync(src, dst, { recursive: true });
  }
  console.log(
    "[build-desktop] refreshed bundled-server (node_modules reused; --skip-sidecar-install)",
  );
} else {
  if (existsSync(bundledDst)) rmSync(bundledDst, { recursive: true, force: true });

  // 1. Copy the non-node_modules bits (server.js, .next/, public/, package.json).
  cpSync(standaloneDir, bundledDst, { recursive: true });
  rmSync(path.join(bundledDst, "node_modules"), { recursive: true, force: true });
  console.log(
    "[build-desktop] copied .next/standalone → src-tauri/bundled-server (node_modules stripped)",
  );

  // 2. Rebuild node_modules with npm in a flat layout.
  const npmResult = spawnSync(
    "npm",
    [
      "install",
      "--omit=dev",
      "--no-audit",
      "--no-fund",
    ],
    {
      cwd: bundledDst,
      stdio: "inherit",
      env: process.env,
    },
  );
  if (npmResult.status !== 0) {
    console.error("[build-desktop] npm install failed in bundled-server");
    process.exit(npmResult.status ?? 1);
  }
  console.log(
    "[build-desktop] installed production deps (flat layout) in src-tauri/bundled-server",
  );
}

console.log("[build-desktop] done");
