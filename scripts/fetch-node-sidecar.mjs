#!/usr/bin/env node
/**
 * Fetch Node.js for a given Rust target triple and place it at
 * src-tauri/binaries/node-<triple>[.exe] for Tauri's externalBin.
 *
 * Usage:
 *   node scripts/fetch-node-sidecar.mjs                   # auto-detect host target
 *   node scripts/fetch-node-sidecar.mjs --target <triple> # explicit
 *
 * Idempotent: a sidecar ".version" file records what's installed.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const NODE_VERSION = "v22.14.0";

const TARGETS = {
  "x86_64-unknown-linux-gnu":   { archive: "node-v22.14.0-linux-x64.tar.xz",    member: "node-v22.14.0-linux-x64/bin/node",    out: "node",     sidecarExt: "" },
  "aarch64-unknown-linux-gnu":  { archive: "node-v22.14.0-linux-arm64.tar.xz",  member: "node-v22.14.0-linux-arm64/bin/node",  out: "node",     sidecarExt: "" },
  "x86_64-apple-darwin":        { archive: "node-v22.14.0-darwin-x64.tar.xz",   member: "node-v22.14.0-darwin-x64/bin/node",   out: "node",     sidecarExt: "" },
  "aarch64-apple-darwin":       { archive: "node-v22.14.0-darwin-arm64.tar.xz", member: "node-v22.14.0-darwin-arm64/bin/node", out: "node",     sidecarExt: "" },
  "x86_64-pc-windows-msvc":     { archive: "node-v22.14.0-win-x64.zip",         member: "node-v22.14.0-win-x64/node.exe",      out: "node.exe", sidecarExt: ".exe" },
};

function hostTriple() {
  const plat = process.platform;
  const arch = process.arch;
  if (plat === "linux" && arch === "x64") return "x86_64-unknown-linux-gnu";
  if (plat === "linux" && arch === "arm64") return "aarch64-unknown-linux-gnu";
  if (plat === "darwin" && arch === "arm64") return "aarch64-apple-darwin";
  if (plat === "darwin" && arch === "x64") return "x86_64-apple-darwin";
  if (plat === "win32" && arch === "x64") return "x86_64-pc-windows-msvc";
  throw new Error(`Unsupported host platform: ${plat}/${arch}`);
}

async function download(url, dest) {
  console.log(`[fetch-node] GET ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed ${res.status}: ${url}`);
  const out = createWriteStream(dest);
  const reader = res.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    out.write(value);
  }
  await new Promise((resolve) => out.end(resolve));
}

function extractArchive(archive, member, outPath) {
  // tar handles both .tar.xz and .zip (Windows 10+ ships a native tar that supports zip).
  const tmp = path.join(tmpdir(), `morris-node-${Date.now()}`);
  mkdirSync(tmp, { recursive: true });
  const res = spawnSync("tar", ["-xf", archive, "-C", tmp, member], { stdio: "inherit" });
  if (res.status !== 0) throw new Error(`tar extraction failed: ${archive}`);
  const extracted = path.join(tmp, member);
  if (!existsSync(extracted)) throw new Error(`Archive member missing: ${extracted}`);
  // Preserve exec bits — tar usually does, but be explicit.
  if (process.platform !== "win32") spawnSync("chmod", ["+x", extracted]);
  mkdirSync(path.dirname(outPath), { recursive: true });
  // Cross-platform move
  const mv = process.platform === "win32" ? "move" : "mv";
  const mvRes = spawnSync(mv, [extracted, outPath], { shell: process.platform === "win32" });
  if (mvRes.status !== 0) throw new Error(`Failed to move ${extracted} to ${outPath}`);
  rmSync(tmp, { recursive: true, force: true });
}

async function main() {
  const argv = process.argv.slice(2);
  const targetFlagIdx = argv.indexOf("--target");
  const target = targetFlagIdx >= 0 ? argv[targetFlagIdx + 1] : hostTriple();
  const config = TARGETS[target];
  if (!config) throw new Error(`Unknown target: ${target}. Known: ${Object.keys(TARGETS).join(", ")}`);

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(__dirname, "..");
  const binDir = path.join(repoRoot, "src-tauri", "binaries");
  const sidecarPath = path.join(binDir, `node-${target}${config.sidecarExt}`);
  const versionFile = `${sidecarPath}.version`;

  // Idempotency check
  const installed = existsSync(versionFile) ? readFileSync(versionFile, "utf8").trim() : null;
  if (installed === NODE_VERSION && existsSync(sidecarPath)) {
    console.log(`[fetch-node] ${target}: already ${NODE_VERSION} at ${sidecarPath}`);
    return;
  }

  mkdirSync(binDir, { recursive: true });
  const archivePath = path.join(binDir, config.archive);
  const url = `https://nodejs.org/dist/${NODE_VERSION}/${config.archive}`;
  await download(url, archivePath);

  extractArchive(archivePath, config.member, sidecarPath);

  // Record version + a local sha256 fingerprint (useful for later integrity checks).
  const hash = createHash("sha256").update(readFileSync(sidecarPath)).digest("hex");
  writeFileSync(versionFile, NODE_VERSION);
  writeFileSync(`${sidecarPath}.sha256`, hash);

  rmSync(archivePath, { force: true });

  console.log(`[fetch-node] ${target}: Node ${NODE_VERSION} installed at ${sidecarPath} (sha256 ${hash.slice(0, 12)}…)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
