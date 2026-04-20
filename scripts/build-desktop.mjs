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

// On Windows, pnpm/npm/node-gyp etc. install as .cmd/.bat shims. Node ≥20
// refuses to spawn those without shell:true (CVE-2024-27980 hardening), and
// the spawn attempt surfaces as `result.error` with a null status — silently
// exiting 1 unless we print it. `shell:true` is harmless on POSIX.
const WIN = process.platform === "win32";

function run(cmd, args) {
  const result = spawnSync(cmd, args, {
    cwd: projectRoot,
    stdio: "inherit",
    env: process.env,
    shell: WIN,
  });
  if (result.error) {
    console.error(`[build-desktop] failed to spawn \`${cmd}\`:`, result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const skipBuild = process.argv.includes("--no-build");
const skipSidecarInstall =
  process.argv.includes("--skip-sidecar-install") ||
  process.env.MORRIS_SKIP_SIDECAR_INSTALL === "1";

const targetPlatformIdx = process.argv.indexOf("--target-platform");
const targetPlatform =
  targetPlatformIdx >= 0
    ? process.argv[targetPlatformIdx + 1]
    : (process.env.MORRIS_TARGET_PLATFORM ?? process.platform);

if (!["linux", "win32", "darwin"].includes(targetPlatform)) {
  console.error(
    `[build-desktop] --target-platform must be linux|win32|darwin, got "${targetPlatform}"`,
  );
  process.exit(1);
}

// Fetch the Node sidecar binary for the host platform before Tauri bundles.
// Idempotent — the script short-circuits when the binary is already present
// at the pinned version. `--skip-sidecar-install` below governs only the
// npm-install step, not this fetch (the bundled Node must always exist for
// the Tauri bundler to pick it up). A CI job targeting a different triple
// must invoke scripts/fetch-node-sidecar.mjs itself before `pnpm tauri:build`,
// passing --target explicitly.
run("node", [path.join(__dirname, "fetch-node-sidecar.mjs")]);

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

const drizzleSrc = path.join(projectRoot, "drizzle");
const drizzleDst = path.join(standaloneDir, "drizzle");
if (existsSync(drizzleSrc)) {
  if (existsSync(drizzleDst)) rmSync(drizzleDst, { recursive: true, force: true });
  cpSync(drizzleSrc, drizzleDst, { recursive: true });
  console.log("[build-desktop] copied drizzle/ → .next/standalone/drizzle");
}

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
  // Refresh server.js, package.json, .next/, public/, drizzle/ but leave node_modules.
  for (const entry of ["server.js", "package.json", ".next", "public", "drizzle"]) {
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
  //
  // We force `npm_config_target` to the bundled Node version so that
  // prebuild-install (used by native addons like better-sqlite3) fetches
  // prebuilt binaries compiled for the exact NODE_MODULE_VERSION that the
  // bundled runtime speaks. Without this, `npm install` runs under the HOST
  // Node — which on a developer machine may be newer than 22.14.0 — and the
  // fetched .node binary targets a different ABI, producing
  //     Error: NODE_MODULE_VERSION XXX. This version of Node.js requires
  //     NODE_MODULE_VERSION YYY.
  // when the bundled sidecar tries to load it at runtime. CI hides this
  // because actions/setup-node@v4 already pins Node 22.
  //
  // Keep this in sync with NODE_VERSION in scripts/fetch-node-sidecar.mjs.
  const BUNDLED_NODE_VERSION = "22.14.0";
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
      shell: WIN,
      env: {
        ...process.env,
        npm_config_target: BUNDLED_NODE_VERSION,
        npm_config_runtime: "node",
        npm_config_build_from_source: "false",
        // Two env names intentional: `npm_config_target_platform` /
        // `_target_arch` are the knobs `node-gyp` reads, while
        // `npm_config_platform` / `_arch` are what `prebuild-install`
        // reads (see prebuild-install/rc.js). Setting both covers
        // native addons that fall through either path. Without the
        // prebuild-install pair, `better-sqlite3` silently returns a
        // host-platform .node even when asked to cross-target.
        npm_config_target_platform: targetPlatform,
        npm_config_target_arch: "x64",
        npm_config_platform: targetPlatform,
        npm_config_arch: "x64",
      },
    },
  );
  if (npmResult.error) {
    console.error("[build-desktop] failed to spawn `npm`:", npmResult.error);
    process.exit(1);
  }
  if (npmResult.status !== 0) {
    console.error("[build-desktop] npm install failed in bundled-server");
    process.exit(npmResult.status ?? 1);
  }
  console.log(
    `[build-desktop] installed production deps (flat layout, native addons targeting Node ${BUNDLED_NODE_VERSION} / ${targetPlatform}-x64) in src-tauri/bundled-server`,
  );
}

console.log("[build-desktop] done");
